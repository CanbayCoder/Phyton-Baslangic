// Global variables
let stockData = [];
let priceChart = null;
let volumeChart = null;

// DOM elements
const uploadBtn = document.getElementById('uploadBtn');
const csvFile = document.getElementById('csvFile');
const uploadArea = document.getElementById('uploadArea');
const uploadSection = document.getElementById('uploadSection');
const analysisSection = document.getElementById('analysisSection');
const loadSampleBtn = document.getElementById('loadSampleBtn');

// Initialize the application
document.addEventListener('DOMContentLoaded', function() {
    initializeEventListeners();
});

function initializeEventListeners() {
    // Upload button click
    uploadBtn.addEventListener('click', () => csvFile.click());
    
    // File input change
    csvFile.addEventListener('change', handleFileUpload);
    
    // Drag and drop functionality
    uploadArea.addEventListener('dragover', handleDragOver);
    uploadArea.addEventListener('dragleave', handleDragLeave);
    uploadArea.addEventListener('drop', handleDrop);
    uploadArea.addEventListener('click', () => csvFile.click());
    
    // Sample data button
    loadSampleBtn.addEventListener('click', loadSampleData);
    
    // Chart period buttons
    document.addEventListener('click', function(e) {
        if (e.target.classList.contains('btn-outline') && e.target.dataset.period) {
            handlePeriodChange(e.target.dataset.period);
        }
    });
}

// File upload handlers
function handleFileUpload(event) {
    const file = event.target.files[0];
    if (file && file.type === 'text/csv') {
        processFile(file);
    } else {
        showMessage('Lütfen geçerli bir CSV dosyası seçin.', 'error');
    }
}

function handleDragOver(e) {
    e.preventDefault();
    uploadArea.style.borderColor = '#764ba2';
    uploadArea.style.backgroundColor = 'rgba(102, 126, 234, 0.15)';
}

function handleDragLeave(e) {
    e.preventDefault();
    uploadArea.style.borderColor = '#667eea';
    uploadArea.style.backgroundColor = 'rgba(102, 126, 234, 0.05)';
}

function handleDrop(e) {
    e.preventDefault();
    uploadArea.style.borderColor = '#667eea';
    uploadArea.style.backgroundColor = 'rgba(102, 126, 234, 0.05)';
    
    const files = e.dataTransfer.files;
    if (files.length > 0 && files[0].type === 'text/csv') {
        processFile(files[0]);
    } else {
        showMessage('Lütfen geçerli bir CSV dosyası bırakın.', 'error');
    }
}

// File processing
function processFile(file) {
    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const csv = e.target.result;
            stockData = parseCSV(csv);
            if (stockData.length > 0) {
                showMessage('Dosya başarıyla yüklendi!', 'success');
                displayAnalysis();
            } else {
                showMessage('CSV dosyası boş veya geçersiz format.', 'error');
            }
        } catch (error) {
            showMessage('Dosya işlenirken hata oluştu: ' + error.message, 'error');
        }
    };
    reader.readAsText(file);
}

// CSV parsing
function parseCSV(csv) {
    const lines = csv.split('\n');
    const data = [];
    
    // Skip header row
    for (let i = 1; i < lines.length; i++) {
        const line = lines[i].trim();
        if (line) {
            const values = line.split(',');
            if (values.length >= 6) {
                const row = {
                    date: new Date(values[0]),
                    open: parseFloat(values[1]),
                    high: parseFloat(values[2]),
                    low: parseFloat(values[3]),
                    close: parseFloat(values[4]),
                    volume: parseInt(values[5])
                };
                
                // Calculate daily change
                if (i > 1) {
                    const prevClose = data[data.length - 1].close;
                    row.change = ((row.close - prevClose) / prevClose) * 100;
                } else {
                    row.change = 0;
                }
                
                data.push(row);
            }
        }
    }
    
    return data;
}

// Sample data loading
function loadSampleData() {
    const sampleData = generateSampleData();
    stockData = sampleData;
    showMessage('Örnek veri yüklendi!', 'success');
    displayAnalysis();
}

function generateSampleData() {
    const data = [];
    const startDate = new Date('2023-01-01');
    let price = 100;
    let volume = 1000000;
    
    for (let i = 0; i < 365; i++) {
        const date = new Date(startDate);
        date.setDate(date.getDate() + i);
        
        // Generate realistic price movement
        const change = (Math.random() - 0.5) * 0.05; // ±2.5% daily change
        const open = price;
        const close = price * (1 + change);
        const high = Math.max(open, close) * (1 + Math.random() * 0.02);
        const low = Math.min(open, close) * (1 - Math.random() * 0.02);
        
        // Generate volume with some correlation to price movement
        const volumeChange = Math.abs(change) * 2 + Math.random() * 0.5;
        volume = Math.max(500000, volume * (1 + volumeChange - 0.5));
        
        data.push({
            date: date,
            open: parseFloat(open.toFixed(2)),
            high: parseFloat(high.toFixed(2)),
            low: parseFloat(low.toFixed(2)),
            close: parseFloat(close.toFixed(2)),
            volume: Math.round(volume),
            change: parseFloat((change * 100).toFixed(2))
        });
        
        price = close;
    }
    
    return data;
}

// Display analysis
function displayAnalysis() {
    uploadSection.style.display = 'none';
    analysisSection.style.display = 'block';
    
    updateSummaryCards();
    createCharts();
    updateTechnicalAnalysis();
    updateDataTable();
}

// Update summary cards
function updateSummaryCards() {
    const prices = stockData.map(d => d.close);
    const volumes = stockData.map(d => d.volume);
    const changes = stockData.map(d => d.change);
    
    document.getElementById('totalData').textContent = stockData.length.toLocaleString();
    document.getElementById('maxPrice').textContent = Math.max(...prices).toFixed(2);
    document.getElementById('minPrice').textContent = Math.min(...prices).toFixed(2);
    
    const avgReturn = changes.reduce((sum, change) => sum + change, 0) / changes.length;
    document.getElementById('avgReturn').textContent = avgReturn.toFixed(2);
}

// Create charts
function createCharts() {
    createPriceChart();
    createVolumeChart();
}

function createPriceChart() {
    const ctx = document.getElementById('priceChart').getContext('2d');
    
    if (priceChart) {
        priceChart.destroy();
    }
    
    const labels = stockData.map(d => d.date.toLocaleDateString('tr-TR'));
    const closePrices = stockData.map(d => d.close);
    const highPrices = stockData.map(d => d.high);
    const lowPrices = stockData.map(d => d.low);
    
    priceChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: 'Kapanış Fiyatı',
                data: closePrices,
                borderColor: '#667eea',
                backgroundColor: 'rgba(102, 126, 234, 0.1)',
                borderWidth: 3,
                fill: true,
                tension: 0.4
            }, {
                label: 'Yüksek Fiyat',
                data: highPrices,
                borderColor: '#6bcf7f',
                backgroundColor: 'rgba(107, 207, 127, 0.1)',
                borderWidth: 2,
                fill: false,
                tension: 0.4
            }, {
                label: 'Düşük Fiyat',
                data: lowPrices,
                borderColor: '#ff6b6b',
                backgroundColor: 'rgba(255, 107, 107, 0.1)',
                borderWidth: 2,
                fill: false,
                tension: 0.4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'top',
                },
                tooltip: {
                    mode: 'index',
                    intersect: false,
                }
            },
            scales: {
                x: {
                    display: true,
                    title: {
                        display: true,
                        text: 'Tarih'
                    }
                },
                y: {
                    display: true,
                    title: {
                        display: true,
                        text: 'Fiyat (TL)'
                    }
                }
            },
            interaction: {
                mode: 'nearest',
                axis: 'x',
                intersect: false
            }
        }
    });
}

function createVolumeChart() {
    const ctx = document.getElementById('volumeChart').getContext('2d');
    
    if (volumeChart) {
        volumeChart.destroy();
    }
    
    const labels = stockData.map(d => d.date.toLocaleDateString('tr-TR'));
    const volumes = stockData.map(d => d.volume);
    
    volumeChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [{
                label: 'Hacim',
                data: volumes,
                backgroundColor: 'rgba(102, 126, 234, 0.6)',
                borderColor: '#667eea',
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                }
            },
            scales: {
                x: {
                    display: true,
                    title: {
                        display: true,
                        text: 'Tarih'
                    }
                },
                y: {
                    display: true,
                    title: {
                        display: true,
                        text: 'Hacim'
                    },
                    ticks: {
                        callback: function(value) {
                            return value.toLocaleString('tr-TR');
                        }
                    }
                }
            }
        }
    });
}

// Update technical analysis
function updateTechnicalAnalysis() {
    updateMovingAverages();
    updateVolatility();
    updateRSI();
}

function updateMovingAverages() {
    const prices = stockData.map(d => d.close);
    
    const ma5 = calculateMovingAverage(prices, 5);
    const ma20 = calculateMovingAverage(prices, 20);
    const ma50 = calculateMovingAverage(prices, 50);
    
    document.getElementById('ma5').textContent = ma5.toFixed(2);
    document.getElementById('ma20').textContent = ma20.toFixed(2);
    document.getElementById('ma50').textContent = ma50.toFixed(2);
}

function calculateMovingAverage(prices, period) {
    if (prices.length < period) return 0;
    const sum = prices.slice(-period).reduce((a, b) => a + b, 0);
    return sum / period;
}

function updateVolatility() {
    const changes = stockData.map(d => d.change);
    const mean = changes.reduce((sum, change) => sum + change, 0) / changes.length;
    const variance = changes.reduce((sum, change) => sum + Math.pow(change - mean, 2), 0) / changes.length;
    const volatility = Math.sqrt(variance);
    
    document.getElementById('volatility').textContent = volatility.toFixed(2);
}

function updateRSI() {
    const prices = stockData.map(d => d.close);
    const rsi = calculateRSI(prices, 14);
    
    document.getElementById('rsi').textContent = rsi.toFixed(2);
    
    // Update RSI indicator
    const rsiFill = document.getElementById('rsiFill');
    const percentage = Math.min(100, Math.max(0, rsi));
    rsiFill.style.width = percentage + '%';
    
    // Color coding for RSI
    if (rsi > 70) {
        rsiFill.style.backgroundColor = '#ff6b6b'; // Overbought
    } else if (rsi < 30) {
        rsiFill.style.backgroundColor = '#6bcf7f'; // Oversold
    } else {
        rsiFill.style.backgroundColor = '#ffd93d'; // Neutral
    }
}

function calculateRSI(prices, period) {
    if (prices.length < period + 1) return 50;
    
    let gains = 0;
    let losses = 0;
    
    for (let i = 1; i <= period; i++) {
        const change = prices[prices.length - i] - prices[prices.length - i - 1];
        if (change > 0) {
            gains += change;
        } else {
            losses += Math.abs(change);
        }
    }
    
    const avgGain = gains / period;
    const avgLoss = losses / period;
    
    if (avgLoss === 0) return 100;
    
    const rs = avgGain / avgLoss;
    return 100 - (100 / (1 + rs));
}

// Update data table
function updateDataTable() {
    const tbody = document.getElementById('tableBody');
    tbody.innerHTML = '';
    
    // Show last 20 records
    const recentData = stockData.slice(-20).reverse();
    
    recentData.forEach(row => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${row.date.toLocaleDateString('tr-TR')}</td>
            <td>${row.open.toFixed(2)}</td>
            <td>${row.high.toFixed(2)}</td>
            <td>${row.low.toFixed(2)}</td>
            <td>${row.close.toFixed(2)}</td>
            <td>${row.volume.toLocaleString('tr-TR')}</td>
            <td class="${row.change >= 0 ? 'positive' : 'negative'}">
                ${row.change >= 0 ? '+' : ''}${row.change.toFixed(2)}%
            </td>
        `;
        tbody.appendChild(tr);
    });
}

// Handle period change
function handlePeriodChange(period) {
    // Update active button
    document.querySelectorAll('.btn-outline').forEach(btn => {
        btn.classList.remove('active');
    });
    event.target.classList.add('active');
    
    // Filter data based on period
    let filteredData = stockData;
    const now = new Date();
    
    switch (period) {
        case '1m':
            const oneMonthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
            filteredData = stockData.filter(d => d.date >= oneMonthAgo);
            break;
        case '3m':
            const threeMonthsAgo = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
            filteredData = stockData.filter(d => d.date >= threeMonthsAgo);
            break;
        case '6m':
            const sixMonthsAgo = new Date(now.getTime() - 180 * 24 * 60 * 60 * 1000);
            filteredData = stockData.filter(d => d.date >= sixMonthsAgo);
            break;
    }
    
    // Update charts with filtered data
    updateChartsWithData(filteredData);
}

function updateChartsWithData(data) {
    if (priceChart) {
        const labels = data.map(d => d.date.toLocaleDateString('tr-TR'));
        const closePrices = data.map(d => d.close);
        const highPrices = data.map(d => d.high);
        const lowPrices = data.map(d => d.low);
        
        priceChart.data.labels = labels;
        priceChart.data.datasets[0].data = closePrices;
        priceChart.data.datasets[1].data = highPrices;
        priceChart.data.datasets[2].data = lowPrices;
        priceChart.update();
    }
    
    if (volumeChart) {
        const labels = data.map(d => d.date.toLocaleDateString('tr-TR'));
        const volumes = data.map(d => d.volume);
        
        volumeChart.data.labels = labels;
        volumeChart.data.datasets[0].data = volumes;
        volumeChart.update();
    }
}

// Utility functions
function showMessage(message, type) {
    // Remove existing messages
    const existingMessages = document.querySelectorAll('.message');
    existingMessages.forEach(msg => msg.remove());
    
    // Create new message
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${type}`;
    messageDiv.textContent = message;
    
    // Insert message
    const container = document.querySelector('.container');
    container.insertBefore(messageDiv, container.firstChild);
    
    // Auto remove after 5 seconds
    setTimeout(() => {
        if (messageDiv.parentNode) {
            messageDiv.remove();
        }
    }, 5000);
}

// Add CSS for positive/negative values
const style = document.createElement('style');
style.textContent = `
    .positive {
        color: #27ae60;
        font-weight: 600;
    }
    .negative {
        color: #e74c3c;
        font-weight: 600;
    }
`;
document.head.appendChild(style);