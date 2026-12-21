declare const Chart: any;

export interface CategoriaChartData {
  categoria: string;
  cantidad: number;
}

export function crearProductosChart(
  canvas: HTMLCanvasElement,
  categorias: CategoriaChartData[],
  maxCategoria: number,
): any {
  if (typeof Chart === 'undefined') return null;

  const context = canvas.getContext('2d');
  if (!context) return null;

  const gradient = context.createLinearGradient(0, 220, 0, 40);
  gradient.addColorStop(0, 'rgba(94, 114, 228, 0)');
  gradient.addColorStop(1, 'rgba(94, 114, 228, 0.18)');

  return new Chart(context, {
    type: 'line',
    data: {
      labels: categorias.map((categoria) => categoria.categoria),
      datasets: [{
        label: 'Productos',
        data: categorias.map((categoria) => categoria.cantidad),
        borderColor: '#5e72e4',
        backgroundColor: gradient,
        borderWidth: 3,
        pointRadius: 3,
        pointHoverRadius: 5,
        pointBackgroundColor: '#fff',
        pointBorderColor: '#5e72e4',
        pointBorderWidth: 2,
        tension: 0.38,
        fill: true,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 450 },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#344767',
          titleColor: '#fff',
          bodyColor: '#fff',
          padding: 10,
          cornerRadius: 8,
          displayColors: false,
        },
      },
      interaction: { intersect: false, mode: 'index' },
      scales: {
        x: {
          grid: { display: false, drawBorder: false },
          ticks: {
            color: '#8392ab',
            font: { family: 'Open Sans', size: 11 },
            padding: 10,
            maxRotation: 0,
            autoSkip: true,
            maxTicksLimit: 8,
          },
        },
        y: {
          beginAtZero: true,
          suggestedMax: Math.max(2, maxCategoria),
          grid: {
            drawBorder: false,
            borderDash: [5, 5],
            color: '#edf1f7',
          },
          ticks: {
            precision: 0,
            color: '#8392ab',
            font: { family: 'Open Sans', size: 11 },
            padding: 10,
          },
        },
      },
    },
  });
}
