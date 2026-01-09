// map.js - ArcGIS JavaScript API Integration (AMD)

class HospitalMap {
    constructor(containerId, data) {
        this.containerId = containerId;
        this.data = data;
        this.map = null;
        this.view = null;
        this.hospitalLayer = null;
        this.selectedHospital = null;
        this.arcgis = { Graphic: null, PopupTemplate: null };

        // Hospital coordinates (mock data - in real scenario, geocode from addresses)
        this.hospitalCoordinates = this.generateHospitalCoordinates();
    }

    // Generate mock coordinates for hospitals (spread across US)
    generateHospitalCoordinates() {
        const hospitals = [...new Set(this.data.map(d => d.hospital))];
        const baseCoords = [
            { lat: 40.7128, lng: -74.0060 },   // New York
            { lat: 34.0522, lng: -118.2437 },  // Los Angeles
            { lat: 41.8781, lng: -87.6298 },   // Chicago
            { lat: 29.7604, lng: -95.3698 },   // Houston
            { lat: 33.4484, lng: -112.0740 },  // Phoenix
            { lat: 39.7392, lng: -104.9903 },  // Denver
            { lat: 47.6062, lng: -122.3321 },  // Seattle
            { lat: 25.7617, lng: -80.1918 },   // Miami
            { lat: 42.3601, lng: -71.0589 },   // Boston
            { lat: 37.7749, lng: -122.4194 },  // San Francisco
        ];

        const coords = {};
        hospitals.forEach((hospital, i) => {
            const base = baseCoords[i % baseCoords.length];
            // Add some random offset
            coords[hospital] = {
                lat: base.lat + (Math.random() - 0.5) * 2,
                lng: base.lng + (Math.random() - 0.5) * 2
            };
        });
        return coords;
    }

    // Wait for ArcGIS AMD loader to be available
    waitForArcGIS(timeout = 10000) {
        return new Promise((resolve, reject) => {
            const start = Date.now();
            const check = () => {
                // ArcGIS uses Dojo's AMD loader - check if require is a function
                // and if esri modules are defined
                if (typeof require === 'function') {
                    resolve();
                } else if (Date.now() - start > timeout) {
                    reject(new Error('ArcGIS AMD loader not available after timeout'));
                } else {
                    setTimeout(check, 100);
                }
            };
            check();
        });
    }

    // Initialize ArcGIS map via AMD loader
    async init() {
        try {
            // Wait for ArcGIS to load
            await this.waitForArcGIS();
        } catch (e) {
            console.warn('ArcGIS not available, showing fallback message');
            this.showFallbackMessage();
            return this;
        }

        return new Promise((resolve, reject) => {
            require([
                'esri/Map',
                'esri/views/MapView',
                'esri/layers/GraphicsLayer',
                'esri/Graphic',
                'esri/PopupTemplate'
            ], (Map, MapView, GraphicsLayer, Graphic, PopupTemplate) => {
                try {
                    this.map = new Map({ basemap: 'streets-navigation-vector' });
                    this.view = new MapView({
                        container: this.containerId,
                        map: this.map,
                        center: [-98.5795, 39.8283], // Center of US
                        zoom: 4
                    });

                    this.hospitalLayer = new GraphicsLayer();
                    this.map.add(this.hospitalLayer);

                    // Store references
                    this.arcgis.Graphic = Graphic;
                    this.arcgis.PopupTemplate = PopupTemplate;

                    // Add hospital markers
                    this.addHospitalMarkersArcGIS();

                    // Click handler to filter dashboard
                    this.view.on('click', (event) => {
                        this.view.hitTest(event).then((response) => {
                            if (response.results && response.results.length > 0) {
                                const graphic = response.results[0].graphic;
                                const attrs = graphic && graphic.attributes ? graphic.attributes : {};
                                if (attrs.hospital) {
                                    this.filterByHospital(attrs.hospital);
                                }
                            }
                        });
                    });

                    resolve(this);
                } catch (err) {
                    reject(err);
                }
            });
        });
    }

    // Add hospital markers using ArcGIS GraphicsLayer
    addHospitalMarkersArcGIS() {
        const { Graphic, PopupTemplate } = this.arcgis;
        if (!Graphic) return;

        const hospitalData = this.getHospitalStats();
        this.hospitalLayer.removeAll();

        hospitalData.forEach(hospital => {
            const coords = this.hospitalCoordinates[hospital.name];
            if (!coords) return;

            const color = this.getResultColor(hospital.dominantResult);
            const size = Math.min(30, 10 + hospital.patientCount / 50);

            const symbol = {
                type: 'simple-marker',
                color,
                size,
                outline: { color: '#ffffff', width: 1 }
            };

            const attributes = {
                hospital: hospital.name,
                patientCount: hospital.patientCount,
                avgBilling: hospital.avgBilling,
                totalBilling: hospital.totalBilling,
                dominantResult: hospital.dominantResult,
                resultCounts: hospital.resultCounts
            };

            const popupTemplate = new PopupTemplate({
                title: '{hospital}',
                content: (feature) => {
                    const a = feature.graphic.attributes;
                    return `
                        <div class="hospital-popup">
                            <p><strong>Patients:</strong> ${a.patientCount.toLocaleString()}</p>
                            <p><strong>Avg Billing:</strong> $${(a.avgBilling || 0).toLocaleString(undefined, {maximumFractionDigits: 0})}</p>
                            <p><strong>Total Revenue:</strong> $${(a.totalBilling/1000000).toFixed(2)}M</p>
                            <p><strong>Dominant Result:</strong> ${a.dominantResult}</p>
                            <hr/>
                            <p><strong>Test Results:</strong></p>
                            <ul style="margin:0; padding-left:16px;">
                                <li>Normal: ${a.resultCounts.Normal || 0}</li>
                                <li>Abnormal: ${a.resultCounts.Abnormal || 0}</li>
                                <li>Inconclusive: ${a.resultCounts.Inconclusive || 0}</li>
                            </ul>
                        </div>
                    `;
                }
            });

            const graphic = new Graphic({
                geometry: {
                    type: 'point',
                    longitude: coords.lng,
                    latitude: coords.lat
                },
                symbol,
                attributes,
                popupTemplate
            });

            this.hospitalLayer.add(graphic);
        });
    }

    // Get aggregated hospital statistics
    getHospitalStats() {
        const hospitalGroups = d3.group(this.data, d => d.hospital);
        return Array.from(hospitalGroups, ([name, patients]) => {
            const resultCounts = {};
            patients.forEach(p => {
                resultCounts[p.testResults] = (resultCounts[p.testResults] || 0) + 1;
            });
            const dominantResult = Object.entries(resultCounts).sort((a, b) => b[1] - a[1])[0][0];
            return {
                name,
                patientCount: patients.length,
                avgBilling: d3.mean(patients, p => p.billingAmount),
                totalBilling: d3.sum(patients, p => p.billingAmount),
                dominantResult,
                resultCounts,
                conditions: d3.rollup(patients, v => v.length, d => d.medicalCondition)
            };
        });
    }

    // Get color based on test result
    getResultColor(result) {
        const colors = { Normal: '#28a745', Abnormal: '#dc3545', Inconclusive: '#ffc107' };
        return colors[result] || '#6c757d';
    }

    // Filter dashboard by hospital
    filterByHospital(hospitalName) {
        if (window.dashboardApp) {
            window.dashboardApp.applyFilter('hospital', hospitalName);
        }
    }

    // Update map markers based on filtered data
    updateMarkers(filteredData) {
        this.data = filteredData;
        this.addHospitalMarkersArcGIS();
    }

    // Show fallback message if ArcGIS fails to load
    showFallbackMessage() {
        const container = document.getElementById(this.containerId);
        if (container) {
            const stats = this.getHospitalStats();
            container.innerHTML = `
                <div style="padding: 20px; text-align: center; background: #f8f9fa; height: 100%; display: flex; flex-direction: column; justify-content: center; align-items: center;">
                    <div style="font-size: 48px; margin-bottom: 15px;">🏥</div>
                    <h3 style="margin-bottom: 10px; color: #333;">Hospital Statistics</h3>
                    <p style="color: #666; margin-bottom: 20px;">Map loading... If it doesn't appear, please refresh the page.</p>
                    <div style="text-align: left; background: white; padding: 15px; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
                        <p><strong>Total Hospitals:</strong> ${stats.length}</p>
                        <p><strong>Total Patients:</strong> ${d3.sum(stats, s => s.patientCount).toLocaleString()}</p>
                        <p><strong>Total Revenue:</strong> $${(d3.sum(stats, s => s.totalBilling)/1000000).toFixed(2)}M</p>
                    </div>
                </div>
            `;
        }
    }
}

window.HospitalMap = HospitalMap;