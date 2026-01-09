// main.js - Main Application Controller

class HealthcareDashboard {
    constructor() {
        this.dataProcessor = new DataProcessor();
        this.charts = null;
        this.map = null;
        this.currentFilters = {};
        this.originalData = [];
    }

    async init() {
        this.showLoading(true);
        
        // Safety timeout - hide loading after 15s max
        const loadingTimeout = setTimeout(() => {
            console.warn('Loading timeout reached, forcing hide');
            this.showLoading(false);
        }, 15000);
        
        try {
            // Load and process data - use truncated file for performance
            let data;
            try {
                data = await this.dataProcessor.loadCSV('data/healthcare_dataset_trunc.csv');
            } catch (e) {
                console.warn('Truncated CSV failed, trying full dataset:', e);
                data = await this.dataProcessor.loadCSV('data/healthcare_dataset.csv');
            }
            this.originalData = data;
            console.log('Data loaded:', data.length, 'records');

            // Initialize charts
            this.charts = new HealthcareCharts(data);

            // Render charts first
            this.renderDashboard();

            // Setup filters
            this.setupFilters();

            // Update KPIs
            this.updateKPIs();

            // Try map initialization but don't block the app
            try {
                this.map = new HospitalMap('mapContainer', data);
                if (typeof this.map.init === 'function') {
                    await this.map.init();
                }
            } catch (mapError) {
                console.warn('Map initialization skipped or failed:', mapError);
            }

            console.log('Dashboard initialized successfully!');
        } catch (error) {
            console.error('Error initializing dashboard:', error);
            this.showError(error.message);
        } finally {
            clearTimeout(loadingTimeout);
            // Always hide loading overlay regardless of success or failure
            this.showLoading(false);
        }
    }

    renderDashboard() {
        // Render all charts with error handling
        const safeRender = (fn, name) => {
            try { fn(); } catch (e) { console.warn(`Chart ${name} failed:`, e); }
        };
        
        safeRender(() => this.charts.createTestResultsChart('#testResultsChart'), 'testResults');
        safeRender(() => this.charts.createConditionTestResultsChart('#conditionsChart'), 'conditions');
        safeRender(() => this.charts.createBillingAnalysisChart('#billingChart'), 'billing');
        safeRender(() => this.charts.createDemographicsChart('#demographicsChart'), 'demographics');
        safeRender(() => this.charts.createInsuranceChart('#insuranceChart'), 'insurance');
        
        // New charts
        if (typeof this.charts.createBloodTypeChart === 'function') {
            safeRender(() => this.charts.createBloodTypeChart('#bloodTypeChart'), 'bloodType');
        }
        if (typeof this.charts.createMedicationChart === 'function') {
            safeRender(() => this.charts.createMedicationChart('#medicationChart'), 'medication');
        }
        if (typeof this.charts.createLOSChart === 'function') {
            safeRender(() => this.charts.createLOSChart('#losChart'), 'los');
        }
        if (typeof this.charts.createAdmissionChart === 'function') {
            safeRender(() => this.charts.createAdmissionChart('#admissionChart'), 'admission');
        }
        if (typeof this.charts.createTemporalChart === 'function') {
            safeRender(() => this.charts.createTemporalChart('#temporalChart'), 'temporal');
        }
        
        safeRender(() => this.renderInsightsPanel(), 'insights');
        safeRender(() => this.renderStatisticsPanel(), 'statistics');
        safeRender(() => this.setupChartToggleButtons(), 'toggleButtons');
    }

    setupFilters() {
        // Populate filter dropdowns
        this.populateDropdown('conditionFilter', this.getUniqueValues('medicalCondition'));
        this.populateDropdown('hospitalFilter', this.getUniqueValues('hospital'));
        // Year and other filters if available
        this.populateDropdown('yearFilter', this.getUniqueValues('year'));
        this.populateDropdown('testResultFilter', ['Normal', 'Abnormal', 'Inconclusive']);

        // Add event listeners
        ['yearFilter', 'conditionFilter', 'hospitalFilter', 'testResultFilter']
            .map(id => document.getElementById(id))
            .filter(Boolean)
            .forEach(select => select.addEventListener('change', () => this.applyFilters()));

        // Reset button
        document.getElementById('resetFilters')?.addEventListener('click', () => {
            this.resetFilters();
        });

        // Global search with debounce
        const searchInput = document.getElementById('globalSearch');
        if (searchInput) {
            let searchTimeout;
            searchInput.addEventListener('input', (e) => {
                clearTimeout(searchTimeout);
                searchTimeout = setTimeout(() => {
                    this.applyGlobalSearch(e.target.value.toLowerCase().trim());
                }, 300);
            });
        }
    }

    applyGlobalSearch(query) {
        if (!query) {
            // Reset to current filter state
            this.applyFilters();
            return;
        }

        // Search across multiple fields
        const searchFields = ['name', 'hospital', 'medicalCondition', 'doctor', 'medication', 'testResults', 'insuranceProvider', 'bloodType'];
        
        let filteredData = this.originalData.filter(d => {
            return searchFields.some(field => {
                const value = d[field];
                if (value && typeof value === 'string') {
                    return value.toLowerCase().includes(query);
                }
                return false;
            });
        });

        // Update visualizations with search results
        this.charts.updateCharts(filteredData);
        if (this.map && typeof this.map.updateMarkers === 'function') {
            this.map.updateMarkers(filteredData);
        }
        this.updateKPIs(filteredData);
        this.showFilterStatus(filteredData.length, `Search: "${query}"`);
    }

    populateDropdown(elementId, values) {
        const select = document.getElementById(elementId);
        if (!select) return;

        select.innerHTML = '<option value="All">All</option>';
        values.forEach(value => {
            const option = document.createElement('option');
            option.value = value;
            option.textContent = value;
            select.appendChild(option);
        });
    }

    getUniqueValues(field) {
        return [...new Set(this.originalData.map(d => d[field]))].sort();
    }

    applyFilters() {
        const filters = {
            medicalCondition: document.getElementById('conditionFilter')?.value,
            ageGroup: document.getElementById('ageGroupFilter')?.value,
            gender: document.getElementById('genderFilter')?.value,
            admissionType: document.getElementById('admissionTypeFilter')?.value,
            insuranceProvider: document.getElementById('insuranceFilter')?.value,
            hospital: document.getElementById('hospitalFilter')?.value,
            testResults: document.getElementById('testResultFilter')?.value,
            year: document.getElementById('yearFilter')?.value
        };

        // Filter data
        let filteredData = this.originalData;
        
        Object.entries(filters).forEach(([key, value]) => {
            if (value && value !== 'All') {
                // Handle year filter specially (value is string, data.year is number)
                if (key === 'year') {
                    filteredData = filteredData.filter(d => String(d[key]) === value);
                } else {
                    filteredData = filteredData.filter(d => d[key] === value);
                }
            }
        });

        this.currentFilters = filters;

        // Update all visualizations
        this.charts.updateCharts(filteredData);
        if (this.map && typeof this.map.updateMarkers === 'function') {
            this.map.updateMarkers(filteredData);
        }
        this.updateKPIs(filteredData);

        // Show filter status
        this.showFilterStatus(filteredData.length);
    }

    applyFilter(field, value) {
        const filterMap = {
            'medicalCondition': 'conditionFilter',
            'ageGroup': 'ageGroupFilter',
            'gender': 'genderFilter',
            'admissionType': 'admissionTypeFilter',
            'insuranceProvider': 'insuranceFilter',
            'hospital': 'hospitalFilter',
            'testResults': 'testResultFilter'
        };

        const selectId = filterMap[field];
        if (selectId) {
            const select = document.getElementById(selectId);
            if (select) {
                select.value = value;
                this.applyFilters();
            }
        }
    }

    resetFilters() {
        // Reset dropdown filters
        ['yearFilter', 'conditionFilter', 'hospitalFilter', 'testResultFilter']
            .map(id => document.getElementById(id))
            .filter(Boolean)
            .forEach(select => { select.value = 'All'; });
        
        // Clear search input
        const searchInput = document.getElementById('globalSearch');
        if (searchInput) {
            searchInput.value = '';
        }
        
        this.currentFilters = {};
        this.charts.updateCharts(this.originalData);
        if (this.map && typeof this.map.updateMarkers === 'function') {
            this.map.updateMarkers(this.originalData);
        }
        this.updateKPIs();
        this.hideFilterStatus();
    }

    updateKPIs(data = this.originalData) {
        // Calculate test result distribution
        const testResults = d3.rollup(data, v => v.length, d => d.testResults);
        const totalCount = data.length;
        const normalCount = testResults.get('Normal') || 0;
        const abnormalCount = testResults.get('Abnormal') || 0;
        
        const stats = {
            totalPatients: data.length,
            uniquePatients: new Set(data.map(d => d.name)).size,
            totalRevenue: d3.sum(data, d => d.billingAmount > 0 ? d.billingAmount : 0),
            avgBilling: d3.mean(data, d => d.billingAmount),
            avgLOS: d3.mean(data, d => d.lengthOfStay),
            totalHospitals: new Set(data.map(d => d.hospital)).size,
            normalRate: totalCount > 0 ? (normalCount / totalCount * 100) : 0,
            abnormalRate: totalCount > 0 ? (abnormalCount / totalCount * 100) : 0
        };

        // Update KPI displays
        this.setKPI('totalPatients', stats.totalPatients.toLocaleString());
        this.setKPI('uniquePatients', stats.uniquePatients.toLocaleString());
        this.setKPI('totalRevenue', `$${(stats.totalRevenue / 1000000).toFixed(2)}M`);
        this.setKPI('avgBilling', `$${stats.avgBilling.toLocaleString(undefined, {maximumFractionDigits: 0})}`);
        this.setKPI('avgStay', `${stats.avgLOS.toFixed(1)} days`);
        this.setKPI('totalHospitals', stats.totalHospitals.toLocaleString());
        this.setKPI('normalRate', `${stats.normalRate.toFixed(1)}%`);
        this.setKPI('abnormalRate', `${stats.abnormalRate.toFixed(1)}%`);
    }

    setKPI(id, value) {
        const element = document.getElementById(id);
        if (element) {
            element.textContent = value;
        }
    }

    showFilterStatus(count, label = '') {
        const status = document.getElementById('filterStatus');
        if (status) {
            const filterText = label || 'Filtered results';
            status.innerHTML = `
                <span class="filter-badge">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:14px;height:14px;vertical-align:middle;margin-right:5px;">
                        <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>
                    </svg>
                    ${filterText}: Showing <strong>${count.toLocaleString()}</strong> of <strong>${this.originalData.length.toLocaleString()}</strong> records
                </span>
            `;
            status.style.display = 'block';
        }
    }

    hideFilterStatus() {
        const status = document.getElementById('filterStatus');
        if (status) {
            status.style.display = 'none';
        }
    }

    showLoading(show) {
        const loader = document.getElementById('loadingOverlay');
        if (loader) {
            loader.style.display = show ? 'flex' : 'none';
        }
    }

    showError(message) {
        const errorDiv = document.getElementById('errorMessage');
        if (errorDiv) {
            errorDiv.textContent = `Error: ${message}`;
            errorDiv.style.display = 'block';
        }
    }

    // Render analytical insights (feature importance + recommended model)
    renderInsightsPanel() {
        const features = [
            'ageGroup', 'gender', 'bloodType',
            'medicalCondition', 'medication',
            'admissionType', 'insuranceProvider', 'hospital',
            'lengthOfStay', 'billingAmount'
        ];

        const importance = this.estimateFeatureImportance(this.originalData, 'testResults', features);
        const top = importance.slice(0, 6);

        // Populate key features list
        const list = document.getElementById('keyFeatures');
        if (list) {
            list.innerHTML = '';
            top.forEach(f => {
                const li = document.createElement('li');
                li.textContent = `${f.feature} — score: ${f.score.toFixed(3)}`;
                list.appendChild(li);
            });
        }

        // Render feature importance bar chart
        const container = d3.select('#featureImportanceChart');
        if (!container.empty()) {
            container.selectAll('*').remove();
            const margin = { top: 20, right: 20, bottom: 40, left: 120 };
            const width = (container.node().clientWidth || 600) - margin.left - margin.right;
            const height = 220 - margin.top - margin.bottom;

            const svg = container.append('svg')
                .attr('width', width + margin.left + margin.right)
                .attr('height', height + margin.top + margin.bottom);
            const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

            const x = d3.scaleLinear()
                .domain([0, d3.max(top, d => d.score)])
                .nice()
                .range([0, width]);
            const y = d3.scaleBand()
                .domain(top.map(d => d.feature))
                .range([0, height])
                .padding(0.2);

            g.selectAll('rect')
                .data(top)
                .enter()
                .append('rect')
                .attr('x', 0)
                .attr('y', d => y(d.feature))
                .attr('height', y.bandwidth())
                .attr('width', d => x(d.score))
                .attr('fill', '#2563eb');

            g.selectAll('text.label')
                .data(top)
                .enter()
                .append('text')
                .attr('class', 'label')
                .attr('x', -8)
                .attr('y', d => y(d.feature) + y.bandwidth() / 2)
                .attr('text-anchor', 'end')
                .attr('alignment-baseline', 'middle')
                .text(d => d.feature);

            g.append('g')
                .attr('transform', `translate(0, ${height})`)
                .call(d3.axisBottom(x).ticks(5));
        }

        const rec = document.getElementById('recommendedModel');
        if (rec) {
            rec.innerHTML = `
                <div style="display: flex; flex-direction: column; gap: 8px;">
                    <div><strong>🌲 Random Forest:</strong> Robust to mixed feature types, handles non-linear interactions, minimal preprocessing required.</div>
                    <div><strong>⚡ XGBoost:</strong> Potentially better performance with careful tuning, efficient training on tabular data.</div>
                    <div><strong>🧠 Logistic Regression:</strong> Interpretable baseline, good for understanding feature coefficients.</div>
                </div>
            `;
        }
        
        // Populate dataset characteristics
        const charList = document.getElementById('datasetCharacteristics');
        if (charList) {
            const numConditions = new Set(this.originalData.map(d => d.medicalCondition)).size;
            const numHospitals = new Set(this.originalData.map(d => d.hospital)).size;
            const dateRange = d3.extent(this.originalData, d => d.dateOfAdmission);
            charList.innerHTML = `
                <li><strong>${this.originalData.length.toLocaleString()}</strong> total patient records</li>
                <li><strong>${numConditions}</strong> unique medical conditions</li>
                <li><strong>${numHospitals}</strong> hospitals represented</li>
                <li>Date range: <strong>${dateRange[0]?.toLocaleDateString() || 'N/A'}</strong> to <strong>${dateRange[1]?.toLocaleDateString() || 'N/A'}</strong></li>
            `;
        }
    }
    
    // Render statistical summary tables
    renderStatisticsPanel() {
        const data = this.originalData;
        
        // Numerical stats
        const numericFeatures = ['age', 'billingAmount', 'lengthOfStay'];
        const tbody = document.getElementById('numericalStatsBody');
        if (tbody) {
            tbody.innerHTML = numericFeatures.map(feature => {
                const values = data.map(d => d[feature]).filter(v => v != null && !isNaN(v));
                const mean = d3.mean(values);
                const std = d3.deviation(values);
                const min = d3.min(values);
                const max = d3.max(values);
                const featureName = feature === 'billingAmount' ? 'Billing ($)' : 
                                   feature === 'lengthOfStay' ? 'Length of Stay' : 'Age';
                return `<tr>
                    <td>${featureName}</td>
                    <td>${mean?.toFixed(1) || '-'}</td>
                    <td>${std?.toFixed(1) || '-'}</td>
                    <td>${min?.toFixed(0) || '-'}</td>
                    <td>${max?.toFixed(0) || '-'}</td>
                </tr>`;
            }).join('');
        }
        
        // Categorical stats
        const catStats = document.getElementById('categoricalStats');
        if (catStats) {
            const categories = ['medicalCondition', 'admissionType', 'insuranceProvider'];
            catStats.innerHTML = categories.map(cat => {
                const counts = d3.rollup(data, v => v.length, d => d[cat]);
                const topValue = Array.from(counts.entries()).sort((a, b) => b[1] - a[1])[0];
                const catName = cat === 'medicalCondition' ? 'Condition' : 
                               cat === 'admissionType' ? 'Admission' : 'Insurance';
                return `<div style="margin-bottom: 6px;"><strong>${catName}:</strong> ${counts.size} unique, most common: ${topValue?.[0]} (${((topValue?.[1] || 0) / data.length * 100).toFixed(1)}%)</div>`;
            }).join('');
        }
    }
    
    // Setup chart toggle buttons
    setupChartToggleButtons() {
        document.querySelectorAll('.chart-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const chartType = e.target.dataset.chart;
                const viewType = e.target.dataset.type;
                
                // Update active state
                e.target.parentElement.querySelectorAll('.chart-btn').forEach(b => b.classList.remove('active'));
                e.target.classList.add('active');
                
                // Re-render chart with new type
                this.updateChartView(chartType, viewType);
            });
        });
    }
    
    updateChartView(chartType, viewType) {
        const chartMethods = {
            'testResults': {
                'pie': () => this.charts.createTestResultsChart('#testResultsChart', 'pie'),
                'bar': () => this.charts.createTestResultsChart('#testResultsChart', 'bar')
            },
            'conditions': {
                'stacked': () => this.charts.createConditionTestResultsChart('#conditionsChart', 'stacked'),
                'grouped': () => this.charts.createConditionTestResultsChart('#conditionsChart', 'grouped')
            },
            'billing': {
                'histogram': () => this.charts.createBillingAnalysisChart('#billingChart', 'histogram'),
                'box': () => this.charts.createBillingAnalysisChart('#billingChart', 'box')
            },
            'demographics': {
                'age': () => this.charts.createDemographicsChart('#demographicsChart', 'age'),
                'gender': () => this.charts.createDemographicsChart('#demographicsChart', 'gender'),
                'blood': () => this.charts.createDemographicsChart('#demographicsChart', 'blood')
            },
            'bloodType': {
                'pie': () => this.charts.createBloodTypeChart('#bloodTypeChart', 'pie'),
                'bar': () => this.charts.createBloodTypeChart('#bloodTypeChart', 'bar')
            },
            'medication': {
                'bar': () => this.charts.createMedicationChart('#medicationChart', 'bar'),
                'result': () => this.charts.createMedicationChart('#medicationChart', 'result')
            },
            'los': {
                'histogram': () => this.charts.createLOSChart('#losChart', 'histogram'),
                'box': () => this.charts.createLOSChart('#losChart', 'box')
            },
            'admission': {
                'pie': () => this.charts.createAdmissionChart('#admissionChart', 'pie'),
                'stacked': () => this.charts.createAdmissionChart('#admissionChart', 'stacked')
            },
            'temporal': {
                'line': () => this.charts.createTemporalChart('#temporalChart', 'line'),
                'area': () => this.charts.createTemporalChart('#temporalChart', 'area')
            }
        };
        
        const method = chartMethods[chartType]?.[viewType];
        if (typeof method === 'function') {
            method();
        }
    }

    // Simple information gain estimate for categorical/quantized features
    estimateFeatureImportance(data, targetKey, featureKeys) {
        const H = (counts) => {
            const total = d3.sum(Object.values(counts));
            return Object.values(counts).reduce((acc, c) => {
                if (c === 0) return acc;
                const p = c / total;
                return acc - p * Math.log2(p);
            }, 0);
        };
        const targetCounts = {};
        data.forEach(d => { targetCounts[d[targetKey]] = (targetCounts[d[targetKey]] || 0) + 1; });
        const baseEntropy = H(targetCounts);

        const scores = featureKeys.map(fk => {
            // Bucket numeric features
            const buckets = {};
            data.forEach(d => {
                let key = d[fk];
                if (key == null) key = 'Unknown';
                if (typeof key === 'number') {
                    // Quantize into 5 bins
                    const v = key;
                    const bin = isFinite(v) ? Math.floor((v - d3.min(data, x => x[fk] || 0)) / Math.max(1, (d3.max(data, x => x[fk] || 0) - d3.min(data, x => x[fk] || 0)) / 5)) : 0;
                    key = `bin_${Math.max(0, Math.min(4, bin))}`;
                }
                buckets[key] = buckets[key] || {};
                const t = d[targetKey];
                buckets[key][t] = (buckets[key][t] || 0) + 1;
            });

            const total = data.length;
            const conditionalEntropy = Object.values(buckets).reduce((acc, counts) => {
                const subset = d3.sum(Object.values(counts));
                return acc + (subset / total) * H(counts);
            }, 0);
            return { feature: fk, score: Math.max(0, baseEntropy - conditionalEntropy) };
        }).sort((a, b) => b.score - a.score);

        return scores;
    }
}

// Initialize on DOM ready
document.addEventListener('DOMContentLoaded', () => {
    console.log('DOMContentLoaded fired');
    window.dashboardApp = new HealthcareDashboard();
    console.log('Dashboard created, calling init...');
    window.dashboardApp.init();
});