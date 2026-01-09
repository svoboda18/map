// dataProcessor.js - Data Loading and Preprocessing

class DataProcessor {
    constructor() {
        this.rawData = [];
        this.processedData = [];
    }

    // Load CSV file
    async loadCSV(filePath) {
        console.log('DataProcessor: Loading CSV from', filePath);
        return new Promise((resolve, reject) => {
            if (typeof d3 === 'undefined' || !d3.csv) {
                reject(new Error('D3 not available'));
                return;
            }
            d3.csv(filePath).then(data => {
                console.log('DataProcessor: Raw data loaded, rows:', data.length);
                this.rawData = data;
                this.processedData = this.preprocessData(data);
                console.log('DataProcessor: Processed data ready, rows:', this.processedData.length);
                resolve(this.processedData);
            }).catch(error => {
                console.error('DataProcessor: CSV load error:', error);
                reject(error);
            });
        });
    }

    // Main preprocessing function
    preprocessData(data) {
        return data.map(row => {
            // Parse dates
            const admissionDate = this.parseDate(row['Date of Admission']);
            const dischargeDate = this.parseDate(row['Discharge Date']);
            
            // Calculate length of stay
            const lengthOfStay = this.calculateLengthOfStay(admissionDate, dischargeDate);
            
            // Parse and clean numeric values
            const age = parseInt(row['Age']) || 0;
            const billingAmount = parseFloat(row['Billing Amount']) || 0;
            const roomNumber = parseInt(row['Room Number']) || 0;
            
            // Clean name (standardize case)
            const name = this.cleanName(row['Name']);
            
            return {
                name: name,
                age: age,
                ageGroup: this.getAgeGroup(age),
                gender: this.cleanGender(row['Gender']),
                bloodType: row['Blood Type']?.trim() || 'Unknown',
                medicalCondition: row['Medical Condition']?.trim() || 'Unknown',
                admissionDate: admissionDate,
                dateOfAdmission: admissionDate, // alias for insights panel
                dischargeDate: dischargeDate,
                lengthOfStay: lengthOfStay,
                losCategory: this.getLOSCategory(lengthOfStay),
                doctor: row['Doctor']?.trim() || 'Unknown',
                hospital: row['Hospital']?.trim() || 'Unknown',
                insuranceProvider: row['Insurance Provider']?.trim() || 'Unknown',
                billingAmount: billingAmount,
                billingCategory: this.getBillingCategory(billingAmount),
                roomNumber: roomNumber,
                admissionType: row['Admission Type']?.trim() || 'Unknown',
                medication: row['Medication']?.trim() || 'Unknown',
                testResults: this.cleanTestResult(row['Test Results']),
                year: admissionDate ? admissionDate.getFullYear() : null,
                month: admissionDate ? admissionDate.getMonth() + 1 : null,
                quarter: admissionDate ? Math.ceil((admissionDate.getMonth() + 1) / 3) : null
            };
        }).filter(row => row.testResults !== 'Unknown'); // Remove rows with missing target variable
    }

    // Parse date string to Date object
    parseDate(dateStr) {
        if (!dateStr) return null;
        const parts = dateStr.split('-');
        if (parts.length === 3) {
            return new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
        }
        return new Date(dateStr);
    }

    // Calculate length of stay in days
    calculateLengthOfStay(admission, discharge) {
        if (!admission || !discharge) return 0;
        const diffTime = Math.abs(discharge - admission);
        return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    }

    // Categorize age into groups
    getAgeGroup(age) {
        if (age <= 18) return '0-18';
        if (age <= 40) return '19-40';
        if (age <= 65) return '41-65';
        return '65+';
    }

    // Categorize length of stay
    getLOSCategory(los) {
        if (los <= 7) return '0-7 days';
        if (los <= 14) return '8-14 days';
        return '15+ days';
    }

    // Categorize billing amount
    getBillingCategory(amount) {
        if (amount < 0) return 'Refund';
        if (amount <= 10000) return 'Low ($0-10K)';
        if (amount <= 25000) return 'Medium ($10K-25K)';
        if (amount <= 40000) return 'High ($25K-40K)';
        return 'Very High ($40K+)';
    }

    // Clean and standardize name
    cleanName(name) {
        if (!name) return 'Unknown';
        return name.split(' ')
            .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
            .join(' ');
    }

    // Clean gender field
    cleanGender(gender) {
        if (!gender) return 'Unknown';
        const g = gender.trim().toLowerCase();
        if (g === 'male' || g === 'm') return 'Male';
        if (g === 'female' || g === 'f') return 'Female';
        return 'Unknown';
    }

    // Clean test result
    cleanTestResult(result) {
        if (!result) return 'Unknown';
        const r = result.trim().toLowerCase();
        if (r === 'normal') return 'Normal';
        if (r === 'abnormal') return 'Abnormal';
        if (r === 'inconclusive') return 'Inconclusive';
        return 'Unknown';
    }

    // Get summary statistics
    getSummaryStats() {
        const data = this.processedData;
        return {
            totalPatients: data.length,
            uniquePatients: new Set(data.map(d => d.name)).size,
            totalRevenue: d3.sum(data, d => d.billingAmount > 0 ? d.billingAmount : 0),
            totalRefunds: Math.abs(d3.sum(data, d => d.billingAmount < 0 ? d.billingAmount : 0)),
            avgBillingAmount: d3.mean(data, d => d.billingAmount),
            avgLengthOfStay: d3.mean(data, d => d.lengthOfStay),
            testResultsDistribution: this.getDistribution('testResults'),
            conditionDistribution: this.getDistribution('medicalCondition'),
            ageGroupDistribution: this.getDistribution('ageGroup'),
            genderDistribution: this.getDistribution('gender'),
            admissionTypeDistribution: this.getDistribution('admissionType'),
            insuranceDistribution: this.getDistribution('insuranceProvider')
        };
    }

    // Get distribution for categorical variable
    getDistribution(field) {
        return d3.rollup(
            this.processedData,
            v => v.length,
            d => d[field]
        );
    }

    // Filter data by criteria
    filterData(filters) {
        return this.processedData.filter(row => {
            for (const [key, value] of Object.entries(filters)) {
                if (value && value !== 'All' && row[key] !== value) {
                    return false;
                }
            }
            return true;
        });
    }

    // Get data grouped by hospital
    getHospitalData() {
        return Array.from(d3.rollup(
            this.processedData,
            v => ({
                patientCount: v.length,
                avgBilling: d3.mean(v, d => d.billingAmount),
                totalBilling: d3.sum(v, d => d.billingAmount),
                testResults: d3.rollup(v, g => g.length, d => d.testResults),
                dominantResult: this.getDominantCategory(v, 'testResults'),
                conditions: d3.rollup(v, g => g.length, d => d.medicalCondition)
            }),
            d => d.hospital
        ), ([hospital, stats]) => ({ hospital, ...stats }));
    }

    // Get dominant category
    getDominantCategory(data, field) {
        const counts = d3.rollup(data, v => v.length, d => d[field]);
        let max = 0, dominant = '';
        counts.forEach((count, category) => {
            if (count > max) {
                max = count;
                dominant = category;
            }
        });
        return dominant;
    }
}

// Export for use in other modules
window.DataProcessor = DataProcessor;