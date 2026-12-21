from decimal import Decimal
from io import BytesIO
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from reportlab.lib import colors
from reportlab.lib.enums import TA_RIGHT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import UsuarioActual, requiere_pantalla
from app.schemas.pedido import PedidoIn

router = APIRouter(prefix="/api/pedidos", tags=["Pedidos"])

DbSession = Annotated[Session, Depends(get_db)]
Cliente = Annotated[dict, Depends(requiere_pantalla("tienda"))]


def obtener_pedido(pedido_id: int, db: Session, usuario_id: int | None = None) -> dict | None:
    filtro_usuario = " AND p.usuario_id = :usuario_id" if usuario_id is not None else ""
    cabecera = db.execute(
        text(
            "SELECT p.id, p.usuario_id, p.total, p.estado, p.creado_en, "
            "u.nombre, u.apellido, u.email "
            "FROM pedidos p JOIN usuarios u ON u.id = p.usuario_id "
            "WHERE p.id = :id" + filtro_usuario
        ),
        {"id": pedido_id, "usuario_id": usuario_id},
    ).mappings().first()
    if cabecera is None:
        return None

    items = db.execute(
        text(
            "SELECT producto_id, nombre_producto, precio_unitario, cantidad, subtotal "
            "FROM detalle_pedido WHERE pedido_id = :id ORDER BY id"
        ),
        {"id": pedido_id},
    ).mappings().all()

    pedido = dict(cabecera)
    pedido["usuario_nombre"] = f"{pedido.pop('nombre')} {pedido.pop('apellido')}".strip()
    pedido["usuario_email"] = pedido.pop("email")
    pedido["items"] = [dict(item) for item in items]
    return pedido


@router.post("", status_code=201)
def crear_pedido(pedido: PedidoIn, usuario: Cliente, db: DbSession):
    cantidades: dict[int, int] = {}
    for item in pedido.items:
        cantidades[item.producto_id] = cantidades.get(item.producto_id, 0) + item.cantidad
    ids = sorted(cantidades)

    try:
        filas = db.execute(
            text(
                "SELECT id, nombre, precio, stock FROM productos "
                "WHERE id = ANY(:ids) ORDER BY id FOR UPDATE"
            ),
            {"ids": ids},
        ).mappings().all()
        productos = {fila["id"]: fila for fila in filas}
        faltantes = [pid for pid in ids if pid not in productos]
        if faltantes:
            raise HTTPException(status_code=404, detail=f"Productos no encontrados: {faltantes}")

        sin_stock = [
            f'"{productos[pid]["nombre"]}" (quedan {productos[pid]["stock"]})'
            for pid in ids
            if productos[pid]["stock"] < cantidades[pid]
        ]
        if sin_stock:
            raise HTTPException(status_code=409, detail="Stock insuficiente: " + ", ".join(sin_stock))

        lineas = []
        total = Decimal("0")
        for pid in ids:
            producto = productos[pid]
            cantidad = cantidades[pid]
            subtotal = producto["precio"] * cantidad
            total += subtotal
            lineas.append({
                "producto_id": pid,
                "nombre": producto["nombre"],
                "precio": producto["precio"],
                "cantidad": cantidad,
                "subtotal": subtotal,
            })

        pedido_id = db.execute(
            text("INSERT INTO pedidos (usuario_id, total) VALUES (:usuario_id, :total) RETURNING id"),
            {"usuario_id": usuario["id"], "total": total},
        ).scalar_one()
        db.execute(
            text(
                "INSERT INTO detalle_pedido "
                "(pedido_id, producto_id, nombre_producto, precio_unitario, cantidad, subtotal) "
                "VALUES (:pedido_id, :producto_id, :nombre, :precio, :cantidad, :subtotal)"
            ),
            [{**linea, "pedido_id": pedido_id} for linea in lineas],
        )
        db.execute(
            text("UPDATE productos SET stock = stock - :cantidad WHERE id = :producto_id"),
            [{"producto_id": linea["producto_id"], "cantidad": linea["cantidad"]} for linea in lineas],
        )
        db.commit()
    except HTTPException:
        db.rollback()
        raise
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="No se pudo completar la compra por falta de stock.")

    return obtener_pedido(pedido_id, db)


@router.get("/mios")
def mis_pedidos(usuario: Cliente, db: DbSession):
    cabeceras = db.execute(
        text(
            "SELECT id, usuario_id, total, estado, creado_en "
            "FROM pedidos WHERE usuario_id = :usuario_id "
            "ORDER BY creado_en DESC, id DESC"
        ),
        {"usuario_id": usuario["id"]},
    ).mappings().all()
    if not cabeceras:
        return []

    ids = [cabecera["id"] for cabecera in cabeceras]
    detalles = db.execute(
        text(
            "SELECT pedido_id, producto_id, nombre_producto, precio_unitario, cantidad, subtotal "
            "FROM detalle_pedido WHERE pedido_id = ANY(:ids) ORDER BY id"
        ),
        {"ids": ids},
    ).mappings().all()
    items_por_pedido: dict[int, list[dict]] = {pedido_id: [] for pedido_id in ids}
    for detalle in detalles:
        item = dict(detalle)
        pedido_id = item.pop("pedido_id")
        items_por_pedido[pedido_id].append(item)
    return [{**cabecera, "items": items_por_pedido[cabecera["id"]]} for cabecera in cabeceras]


@router.get("/todos")
def todos_los_pedidos(usuario: UsuarioActual, db: DbSession):
    if "admin" not in usuario["rol"].strip().lower():
        raise HTTPException(status_code=403, detail="Solo administradores pueden ver todos los pedidos")

    cabeceras = db.execute(
        text(
            "SELECT p.id, p.usuario_id, p.total, p.estado, p.creado_en, "
            "u.nombre, u.apellido, u.email FROM pedidos p "
            "JOIN usuarios u ON u.id = p.usuario_id "
            "ORDER BY p.creado_en DESC, p.id DESC"
        )
    ).mappings().all()
    if not cabeceras:
        return []

    ids = [pedido["id"] for pedido in cabeceras]
    detalles = db.execute(
        text(
            "SELECT pedido_id, producto_id, nombre_producto, precio_unitario, cantidad, subtotal "
            "FROM detalle_pedido WHERE pedido_id = ANY(:ids) ORDER BY id"
        ),
        {"ids": ids},
    ).mappings().all()
    items_por_pedido: dict[int, list[dict]] = {pedido_id: [] for pedido_id in ids}
    for detalle in detalles:
        item = dict(detalle)
        pedido_id = item.pop("pedido_id")
        items_por_pedido[pedido_id].append(item)

    pedidos = []
    for cabecera in cabeceras:
        pedido = dict(cabecera)
        pedido["usuario_nombre"] = f"{pedido.pop('nombre')} {pedido.pop('apellido')}".strip()
        pedido["usuario_email"] = pedido.pop("email")
        pedido["items"] = items_por_pedido[pedido["id"]]
        pedidos.append(pedido)
    return pedidos


@router.get("/mios/{pedido_id}")
def mi_pedido(pedido_id: int, usuario: Cliente, db: DbSession):
    pedido = obtener_pedido(pedido_id, db, usuario["id"])
    if pedido is None:
        raise HTTPException(status_code=404, detail="Pedido no encontrado")
    return pedido


def autorizado_ver_pedido(pedido_id: int, usuario: UsuarioActual, db: Session) -> dict:
    es_admin = "admin" in usuario["rol"].strip().lower()
    pedido = obtener_pedido(pedido_id, db, None if es_admin else usuario["id"])
    if pedido is None:
        raise HTTPException(status_code=404, detail="Pedido no encontrado")
    return pedido


@router.get("/{pedido_id}")
def obtener_un_pedido(pedido_id: int, usuario: UsuarioActual, db: DbSession):
    return autorizado_ver_pedido(pedido_id, usuario, db)


@router.get("/{pedido_id}/pdf")
def descargar_pdf(pedido_id: int, usuario: UsuarioActual, db: DbSession):
    pedido = autorizado_ver_pedido(pedido_id, usuario, db)
    buffer = BytesIO()
    documento = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        rightMargin=42,
        leftMargin=42,
        topMargin=36,
        bottomMargin=36,
        title=f"Comprobante pedido {pedido_id}",
    )
    estilos = getSampleStyleSheet()
    creado = pedido["creado_en"]
    fecha = creado.strftime("%d/%m/%Y %H:%M") if hasattr(creado, "strftime") else str(creado)

    titulo = ParagraphStyle(
        "FacturaTitulo",
        parent=estilos["Title"],
        fontName="Helvetica-Bold",
        fontSize=30,
        leading=34,
        textColor=colors.HexColor("#344767"),
        spaceAfter=0,
    )
    etiqueta = ParagraphStyle(
        "Etiqueta",
        parent=estilos["Normal"],
        fontName="Helvetica-Bold",
        fontSize=7,
        leading=9,
        textColor=colors.HexColor("#8392ab"),
    )
    normal = ParagraphStyle(
        "Dato",
        parent=estilos["Normal"],
        fontSize=9,
        leading=13,
        textColor=colors.HexColor("#344767"),
    )

    contenido = [
        Table(
            [[
                Paragraph("Comprobante", titulo),
                Table(
                    [[
                        Paragraph("<b>PEDIDO</b>", etiqueta),
                        Paragraph(f"#{pedido['id']:09d}", ParagraphStyle(
                            "NumeroPedido",
                            parent=normal,
                            fontName="Helvetica-Bold",
                            fontSize=12,
                            alignment=2,
                        )),
                    ]],
                    colWidths=[82],
                    style=TableStyle([
                        ("ALIGN", (0, 0), (-1, -1), "RIGHT"),
                        ("VALIGN", (0, 0), (-1, -1), "TOP"),
                        ("LINEABOVE", (0, 0), (-1, -1), 1, colors.HexColor("#bba7d3")),
                        ("TOPPADDING", (0, 0), (-1, -1), 8),
                    ]),
                ),
            ]],
            colWidths=[388, 123],
            style=TableStyle([
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LINEBELOW", (0, 0), (-1, -1), 1.5, colors.HexColor("#344767")),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 10),
            ]),
        ),
        Spacer(1, 16),
        Table(
            [[
                [
                    Paragraph("RECEPTOR", etiqueta),
                    Spacer(1, 3),
                    Paragraph(pedido["usuario_nombre"], normal),
                    Paragraph(pedido["usuario_email"], normal),
                ],
                [
                    Paragraph("TALLER TIENDA", etiqueta),
                    Spacer(1, 3),
                    Paragraph("Comprobante de venta", normal),
                    Paragraph("Tienda en línea", normal),
                ],
            ]],
            colWidths=[255, 256],
            style=TableStyle([
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 0),
                ("RIGHTPADDING", (0, 0), (-1, -1), 18),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
            ]),
        ),
        Spacer(1, 10),
        Table(
            [[
                [
                    Paragraph("FECHA", etiqueta),
                    Spacer(1, 3),
                    Paragraph(fecha, normal),
                ],
                [
                    Paragraph("ESTADO", etiqueta),
                    Spacer(1, 3),
                    Paragraph(pedido["estado"].capitalize(), normal),
                ],
            ]],
            colWidths=[255, 256],
            style=TableStyle([
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#fbfcfe")),
                ("BOX", (0, 0), (-1, -1), 0.6, colors.HexColor("#edf1f7")),
                ("LEFTPADDING", (0, 0), (-1, -1), 12),
                ("RIGHTPADDING", (0, 0), (-1, -1), 12),
                ("TOPPADDING", (0, 0), (-1, -1), 9),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 9),
            ]),
        ),
        Spacer(1, 18),
    ]

    filas = [["Descripción", "Cant.", "P. unitario", "Subtotal"]]
    for item in pedido["items"]:
        filas.append([
            item["nombre_producto"],
            str(item["cantidad"]),
            f"${float(item['precio_unitario']):,.2f}",
            f"${float(item['subtotal']):,.2f}",
        ])
    tabla = Table(filas, colWidths=[280, 48, 105, 78], repeatRows=1)
    tabla.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#eef2ff")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.HexColor("#344767")),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("ALIGN", (0, 0), (-1, 0), "LEFT"),
        ("ALIGN", (1, 0), (-1, 0), "RIGHT"),
        ("ALIGN", (1, 1), (-1, -1), "RIGHT"),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("LINEBELOW", (0, 0), (-1, -1), 0.7, colors.HexColor("#dce2ea")),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#fbfcfe")]),
        ("TOPPADDING", (0, 0), (-1, -1), 9),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 9),
        ("LEFTPADDING", (0, 0), (-1, -1), 8),
        ("RIGHTPADDING", (0, 0), (-1, -1), 8),
    ]))
    contenido.extend([
        tabla,
        Spacer(1, 18),
        Table(
            [[
                Paragraph("Total", estilos["Normal"]),
                Paragraph(f"<b>${float(pedido['total']):,.2f}</b>", estilos["Normal"]),
            ]],
            colWidths=[380, 100],
            style=TableStyle([
                ("ALIGN", (1, 0), (1, 0), "RIGHT"),
                ("LINEABOVE", (0, 0), (-1, -1), 1.2, colors.HexColor("#344767")),
                ("TOPPADDING", (0, 0), (-1, -1), 10),
            ]),
        ),
        Spacer(1, 24),
        Paragraph(
            "<font size='8' color='#8392ab'>Comprobante generado por Taller Tienda. No tiene validez tributaria.</font>",
            estilos["Normal"],
        ),
    ])

    documento.build(contenido)
    buffer.seek(0)
    headers = {"Content-Disposition": f"attachment; filename=comprobante-pedido-{pedido_id}.pdf"}
    return StreamingResponse(buffer, media_type="application/pdf", headers=headers)
