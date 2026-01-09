// charts.js - D3.js Visualizations

class HealthcareCharts {
    constructor(data) {
        this.data = data;
        this.colors = {
            testResults: {
                'Normal': '#28a745',
                'Abnormal': '#dc3545',
                'Inconclusive': '#ffc107'
            },
            conditions: d3.scaleOrdinal(d3.schemeTableau10),
            ageGroups: d3.scaleOrdinal(['#1f77b4', '#ff7f0e', '#2ca02c', '#d62728']),
            admissionTypes: {
                'Emergency': '#dc3545',
                'Elective': '#28a745',
                'Urgent': '#ffc107'
            }
        };
        this.tooltip = this.createTooltip();
    }

    createTooltip() {
        return d3.select('body')
            .append('div')
            .attr('class', 'tooltip')
            .style('opacity', 0)
            .style('position', 'absolute')
            .style('background', 'rgba(0,0,0,0.8)')
            .style('color', 'white')
            .style('padding', '10px')
            .style('border-radius', '5px')
            .style('font-size', '12px')
            .style('pointer-events', 'none')
            .style('z-index', 1000);
    }

    // 1. Test Results Distribution - Donut/Bar Chart
    createTestResultsChart(containerId, type = 'pie') {
        const container = d3.select(containerId);
        container.selectAll('*').remove();

        const width = container.node().clientWidth || 350;
        const height = 300;

        const svg = container.append('svg')
            .attr('width', width)
            .attr('height', height);

        // Aggregate data
        const testResultCounts = d3.rollup(
            this.data,
            v => v.length,
            d => d.testResults
        );

        const pieData = Array.from(testResultCounts, ([key, value]) => ({
            label: key,
            value: value
        }));

        if (type === 'pie') {
            const radius = Math.min(width, height) / 2 - 40;
            const g = svg.append('g')
                .attr('transform', `translate(${width/2}, ${height/2})`);

            const pie = d3.pie()
                .value(d => d.value)
                .sort(null);

            const arc = d3.arc()
                .innerRadius(radius * 0.5)
                .outerRadius(radius);

            const arcs = g.selectAll('.arc')
                .data(pie(pieData))
                .enter()
                .append('g')
                .attr('class', 'arc');

            arcs.append('path')
                .attr('d', arc)
                .attr('fill', d => this.colors.testResults[d.data.label])
                .attr('stroke', 'white')
                .attr('stroke-width', 2)
                .style('cursor', 'pointer')
                .on('mouseover', (event, d) => {
                    const percent = ((d.data.value / this.data.length) * 100).toFixed(1);
                    this.tooltip.transition().duration(200).style('opacity', 0.9);
                    this.tooltip.html(`
                        <strong>${d.data.label}</strong><br/>
                        Count: ${d.data.value.toLocaleString()}<br/>
                        Percentage: ${percent}%
                    `)
                    .style('left', (event.pageX + 10) + 'px')
                    .style('top', (event.pageY - 28) + 'px');
                })
                .on('mouseout', () => {
                    this.tooltip.transition().duration(500).style('opacity', 0);
                })
                .on('click', (event, d) => {
                    this.filterByTestResult(d.data.label);
                });

            // Add labels
            arcs.append('text')
                .attr('transform', d => `translate(${arc.centroid(d)})`)
                .attr('text-anchor', 'middle')
                .attr('font-size', '12px')
                .attr('fill', 'white')
                .attr('font-weight', 'bold')
                .text(d => d.data.value);

            // Add legend
            const legend = svg.append('g')
                .attr('transform', `translate(${width - 100}, 20)`);

            pieData.forEach((d, i) => {
                const legendRow = legend.append('g')
                    .attr('transform', `translate(0, ${i * 25})`);
                
                legendRow.append('rect')
                    .attr('width', 15)
                    .attr('height', 15)
                    .attr('fill', this.colors.testResults[d.label]);
                
                legendRow.append('text')
                    .attr('x', 20)
                    .attr('y', 12)
                    .attr('font-size', '11px')
                    .text(d.label);
            });
        } else {
            // Bar chart
            const margin = { top: 40, right: 20, bottom: 50, left: 60 };
            const chartWidth = width - margin.left - margin.right;
            const chartHeight = height - margin.top - margin.bottom;

            const g = svg.append('g')
                .attr('transform', `translate(${margin.left}, ${margin.top})`);

            const x = d3.scaleBand()
                .domain(pieData.map(d => d.label))
                .range([0, chartWidth])
                .padding(0.3);

            const y = d3.scaleLinear()
                .domain([0, d3.max(pieData, d => d.value)])
                .nice()
                .range([chartHeight, 0]);

            g.selectAll('rect')
                .data(pieData)
                .enter()
                .append('rect')
                .attr('x', d => x(d.label))
                .attr('y', d => y(d.value))
                .attr('width', x.bandwidth())
                .attr('height', d => chartHeight - y(d.value))
                .attr('fill', d => this.colors.testResults[d.label])
                .style('cursor', 'pointer')
                .on('mouseover', (event, d) => {
                    const percent = ((d.value / this.data.length) * 100).toFixed(1);
                    this.tooltip.transition().duration(200).style('opacity', 0.9);
                    this.tooltip.html(`<strong>${d.label}</strong><br/>Count: ${d.value.toLocaleString()}<br/>${percent}%`)
                        .style('left', (event.pageX + 10) + 'px')
                        .style('top', (event.pageY - 28) + 'px');
                })
                .on('mouseout', () => this.tooltip.transition().duration(500).style('opacity', 0))
                .on('click', (event, d) => this.filterByTestResult(d.label));

            // Value labels on top of bars
            g.selectAll('.bar-label')
                .data(pieData)
                .enter()
                .append('text')
                .attr('class', 'bar-label')
                .attr('x', d => x(d.label) + x.bandwidth() / 2)
                .attr('y', d => y(d.value) - 5)
                .attr('text-anchor', 'middle')
                .attr('font-size', '11px')
                .attr('font-weight', 'bold')
                .text(d => d.value.toLocaleString());

            g.append('g')
                .attr('transform', `translate(0, ${chartHeight})`)
                .call(d3.axisBottom(x));

            g.append('g')
                .call(d3.axisLeft(y).ticks(6));

            g.append('text')
                .attr('transform', 'rotate(-90)')
                .attr('y', -45)
                .attr('x', -chartHeight / 2)
                .attr('text-anchor', 'middle')
                .attr('font-size', '11px')
                .text('Count');
        }

        // Add title
        svg.append('text')
            .attr('x', width / 2)
            .attr('y', 20)
            .attr('text-anchor', 'middle')
            .attr('font-size', '14px')
            .attr('font-weight', 'bold')
            .text('Test Results Distribution');
    }

    // Temporal admissions over time (line/area)
    createTemporalChart(containerId, type = 'line') {
        const container = d3.select(containerId);
        container.selectAll('*').remove();

        const margin = { top: 40, right: 30, bottom: 60, left: 60 };
        const width = (container.node().clientWidth || 800) - margin.left - margin.right;
        const height = 320 - margin.top - margin.bottom;

        const svg = container.append('svg')
            .attr('width', width + margin.left + margin.right)
            .attr('height', height + margin.top + margin.bottom);
        const g = svg.append('g').attr('transform', `translate(${margin.left}, ${margin.top})`);

        // Aggregate admissions by month (YYYY-MM)
        const parseMonth = d => {
            const y = d.year;
            const m = d.month;
            return y && m ? `${y}-${String(m).padStart(2, '0')}` : null;
        };
        const monthly = Array.from(
            d3.rollup(
                this.data.filter(d => d.year && d.month),
                v => v.length,
                d => parseMonth(d)
            ),
            ([month, count]) => ({ month, count })
        ).sort((a, b) => a.month.localeCompare(b.month));

        const x = d3.scaleBand()
            .domain(monthly.map(d => d.month))
            .range([0, width])
            .padding(0.1);
        const y = d3.scaleLinear()
            .domain([0, d3.max(monthly, d => d.count) || 1])
            .nice()
            .range([height, 0]);

        const line = d3.line()
            .x(d => x(d.month) + x.bandwidth() / 2)
            .y(d => y(d.count))
            .curve(d3.curveMonotoneX);

        if (type === 'area') {
            const area = d3.area()
                .x(d => x(d.month) + x.bandwidth() / 2)
                .y0(height)
                .y1(d => y(d.count))
                .curve(d3.curveMonotoneX);

            g.append('path')
                .datum(monthly)
                .attr('fill', 'rgba(37, 99, 235, 0.3)')
                .attr('d', area);
        }

        g.append('path')
            .datum(monthly)
            .attr('fill', 'none')
            .attr('stroke', '#2563eb')
            .attr('stroke-width', 2)
            .attr('d', line);

        g.selectAll('circle')
            .data(monthly)
            .enter()
            .append('circle')
            .attr('cx', d => x(d.month) + x.bandwidth() / 2)
            .attr('cy', d => y(d.count))
            .attr('r', 3)
            .attr('fill', '#2563eb')
            .style('cursor', 'pointer')
            .on('mouseover', (event, d) => {
                this.tooltip.transition().duration(200).style('opacity', 0.9);
                this.tooltip.html(`<strong>${d.month}</strong><br/>Admissions: ${d.count.toLocaleString()}`)
                    .style('left', (event.pageX + 10) + 'px')
                    .style('top', (event.pageY - 28) + 'px');
            })
            .on('mouseout', () => this.tooltip.transition().duration(500).style('opacity', 0));

        g.append('g')
            .attr('transform', `translate(0, ${height})`)
            .call(d3.axisBottom(x))
            .selectAll('text')
            .attr('transform', 'rotate(-45)')
            .style('text-anchor', 'end')
            .attr('font-size', '10px');

        g.append('g').call(d3.axisLeft(y).ticks(5));

        svg.append('text')
            .attr('x', (width + margin.left + margin.right) / 2)
            .attr('y', 20)
            .attr('text-anchor', 'middle')
            .attr('font-size', '14px')
            .attr('font-weight', 'bold')
            .text('Admissions Over Time');
    }
    // 2. Medical Conditions vs Test Results - Stacked/Grouped Bar Chart
    createConditionTestResultsChart(containerId, type = 'stacked') {
        const container = d3.select(containerId);
        container.selectAll('*').remove();

        const margin = { top: 40, right: 120, bottom: 80, left: 60 };
        const width = (container.node().clientWidth || 600) - margin.left - margin.right;
        const height = 350 - margin.top - margin.bottom;

        const svg = container.append('svg')
            .attr('width', width + margin.left + margin.right)
            .attr('height', height + margin.top + margin.bottom);

        const g = svg.append('g')
            .attr('transform', `translate(${margin.left}, ${margin.top})`);

        // Aggregate data
        const nestedData = d3.rollup(
            this.data,
            v => v.length,
            d => d.medicalCondition,
            d => d.testResults
        );

        const conditions = Array.from(new Set(this.data.map(d => d.medicalCondition)));
        const testResults = ['Normal', 'Abnormal', 'Inconclusive'];

        const stackData = conditions.map(condition => {
            const obj = { condition };
            testResults.forEach(result => {
                obj[result] = nestedData.get(condition)?.get(result) || 0;
            });
            obj.total = testResults.reduce((sum, r) => sum + obj[r], 0);
            return obj;
        }).sort((a, b) => b.total - a.total);

        // Scales
        const x0 = d3.scaleBand()
            .domain(stackData.map(d => d.condition))
            .range([0, width])
            .padding(0.2);

        if (type === 'stacked') {
            const y = d3.scaleLinear()
                .domain([0, d3.max(stackData, d => d.total)])
                .nice()
                .range([height, 0]);

            // Stack generator
            const stack = d3.stack().keys(testResults);
            const series = stack(stackData);

            // Draw stacked bars
            g.selectAll('.series')
                .data(series)
                .enter()
                .append('g')
                .attr('class', 'series')
                .attr('fill', d => this.colors.testResults[d.key])
                .selectAll('rect')
                .data(d => d)
                .enter()
                .append('rect')
                .attr('x', d => x0(d.data.condition))
                .attr('y', d => y(d[1]))
                .attr('height', d => y(d[0]) - y(d[1]))
                .attr('width', x0.bandwidth())
                .style('cursor', 'pointer')
                .on('mouseover', (event, d) => {
                    const key = d3.select(event.target.parentNode).datum().key;
                    this.tooltip.transition().duration(200).style('opacity', 0.9);
                    this.tooltip.html(`
                        <strong>${d.data.condition}</strong><br/>
                        ${key}: ${(d[1] - d[0]).toLocaleString()}<br/>
                        Total: ${d.data.total.toLocaleString()}
                    `)
                    .style('left', (event.pageX + 10) + 'px')
                    .style('top', (event.pageY - 28) + 'px');
                })
                .on('mouseout', () => {
                    this.tooltip.transition().duration(500).style('opacity', 0);
                });

            // Y Axis
            g.append('g').call(d3.axisLeft(y).ticks(5));
        } else {
            // Grouped bar chart
            const x1 = d3.scaleBand()
                .domain(testResults)
                .range([0, x0.bandwidth()])
                .padding(0.05);

            const y = d3.scaleLinear()
                .domain([0, d3.max(stackData, d => d3.max(testResults, r => d[r]))])
                .nice()
                .range([height, 0]);

            g.selectAll('.condition-group')
                .data(stackData)
                .enter()
                .append('g')
                .attr('class', 'condition-group')
                .attr('transform', d => `translate(${x0(d.condition)}, 0)`)
                .selectAll('rect')
                .data(d => testResults.map(result => ({ condition: d.condition, result, value: d[result], total: d.total })))
                .enter()
                .append('rect')
                .attr('x', d => x1(d.result))
                .attr('y', d => y(d.value))
                .attr('width', x1.bandwidth())
                .attr('height', d => height - y(d.value))
                .attr('fill', d => this.colors.testResults[d.result])
                .style('cursor', 'pointer')
                .on('mouseover', (event, d) => {
                    this.tooltip.transition().duration(200).style('opacity', 0.9);
                    this.tooltip.html(`
                        <strong>${d.condition}</strong><br/>
                        ${d.result}: ${d.value.toLocaleString()}<br/>
                        Total: ${d.total.toLocaleString()}
                    `)
                    .style('left', (event.pageX + 10) + 'px')
                    .style('top', (event.pageY - 28) + 'px');
                })
                .on('mouseout', () => {
                    this.tooltip.transition().duration(500).style('opacity', 0);
                });

            // Y Axis
            g.append('g').call(d3.axisLeft(y).ticks(5));
        }

        // X Axis
        g.append('g')
            .attr('transform', `translate(0, ${height})`)
            .call(d3.axisBottom(x0))
            .selectAll('text')
            .attr('transform', 'rotate(-45)')
            .style('text-anchor', 'end')
            .attr('font-size', '10px');

        // Y Axis Label
        g.append('text')
            .attr('transform', 'rotate(-90)')
            .attr('y', -45)
            .attr('x', -height / 2)
            .attr('text-anchor', 'middle')
            .attr('font-size', '12px')
            .text('Number of Patients');

        // Legend
        const legend = svg.append('g')
            .attr('transform', `translate(${width + margin.left + 10}, ${margin.top})`);

        testResults.forEach((result, i) => {
            const legendRow = legend.append('g')
                .attr('transform', `translate(0, ${i * 25})`);
            
            legendRow.append('rect')
                .attr('width', 15)
                .attr('height', 15)
                .attr('fill', this.colors.testResults[result]);
            
            legendRow.append('text')
                .attr('x', 20)
                .attr('y', 12)
                .attr('font-size', '11px')
                .text(result);
        });

        // Title
        svg.append('text')
            .attr('x', (width + margin.left + margin.right) / 2)
            .attr('y', 20)
            .attr('text-anchor', 'middle')
            .attr('font-size', '14px')
            .attr('font-weight', 'bold')
            .text('Medical Conditions vs Test Results');
    }

    // 3. Billing Amount Analysis - Histogram/Box Plot
    createBillingAnalysisChart(containerId, type = 'histogram') {
        const container = d3.select(containerId);
        container.selectAll('*').remove();

        const margin = { top: 40, right: 30, bottom: 80, left: 80 };
        const width = (container.node().clientWidth || 600) - margin.left - margin.right;
        const height = 350 - margin.top - margin.bottom;

        const svg = container.append('svg')
            .attr('width', width + margin.left + margin.right)
            .attr('height', height + margin.top + margin.bottom);

        const g = svg.append('g')
            .attr('transform', `translate(${margin.left}, ${margin.top})`);

        const billingValues = this.data.map(d => d.billingAmount).filter(v => v != null && !isNaN(v));

        if (type === 'histogram') {
            // Histogram view
            const x = d3.scaleLinear()
                .domain([0, d3.max(billingValues) || 50000])
                .range([0, width]);

            const histogram = d3.histogram()
                .value(d => d)
                .domain(x.domain())
                .thresholds(x.ticks(20));

            const bins = histogram(billingValues);

            const y = d3.scaleLinear()
                .domain([0, d3.max(bins, d => d.length)])
                .nice()
                .range([height, 0]);

            g.selectAll('rect')
                .data(bins)
                .enter()
                .append('rect')
                .attr('x', d => x(d.x0) + 1)
                .attr('y', d => y(d.length))
                .attr('width', d => Math.max(0, x(d.x1) - x(d.x0) - 2))
                .attr('height', d => height - y(d.length))
                .attr('fill', '#3498db')
                .style('cursor', 'pointer')
                .on('mouseover', (event, d) => {
                    this.tooltip.transition().duration(200).style('opacity', 0.9);
                    this.tooltip.html(`<strong>$${d.x0.toLocaleString()} - $${d.x1.toLocaleString()}</strong><br/>Patients: ${d.length.toLocaleString()}`)
                        .style('left', (event.pageX + 10) + 'px')
                        .style('top', (event.pageY - 28) + 'px');
                })
                .on('mouseout', () => this.tooltip.transition().duration(500).style('opacity', 0));

            g.append('g')
                .attr('transform', `translate(0, ${height})`)
                .call(d3.axisBottom(x).tickFormat(d => `$${d/1000}K`).ticks(8));

            g.append('g').call(d3.axisLeft(y).ticks(6));

            g.append('text')
                .attr('x', width / 2)
                .attr('y', height + 50)
                .attr('text-anchor', 'middle')
                .attr('font-size', '11px')
                .text('Billing Amount ($)');

            svg.append('text')
                .attr('x', (width + margin.left + margin.right) / 2)
                .attr('y', 20)
                .attr('text-anchor', 'middle')
                .attr('font-size', '14px')
                .attr('font-weight', 'bold')
                .text('Billing Amount Distribution');
        } else {
            // Box plot by condition
            const conditions = Array.from(new Set(this.data.map(d => d.medicalCondition)));
            
            const boxData = conditions.map(condition => {
                const values = this.data
                    .filter(d => d.medicalCondition === condition)
                    .map(d => d.billingAmount)
                    .sort(d3.ascending);
                
                const q1 = d3.quantile(values, 0.25);
                const median = d3.quantile(values, 0.5);
                const q3 = d3.quantile(values, 0.75);
                const iqr = q3 - q1;
                const min = Math.max(d3.min(values), q1 - 1.5 * iqr);
                const max = Math.min(d3.max(values), q3 + 1.5 * iqr);
                
                return { condition, q1, median, q3, min, max, mean: d3.mean(values) };
            });

            const x = d3.scaleBand()
                .domain(conditions)
                .range([0, width])
                .padding(0.3);

            const y = d3.scaleLinear()
                .domain([0, d3.max(boxData, d => d.max) * 1.1])
                .nice()
                .range([height, 0]);

            const boxWidth = x.bandwidth();

            boxData.forEach(d => {
                const boxG = g.append('g')
                    .attr('transform', `translate(${x(d.condition)}, 0)`);

                // Vertical line (whisker)
                boxG.append('line')
                    .attr('x1', boxWidth / 2)
                    .attr('x2', boxWidth / 2)
                    .attr('y1', y(d.min))
                    .attr('y2', y(d.max))
                    .attr('stroke', '#333')
                    .attr('stroke-width', 1);

                // Box
                boxG.append('rect')
                    .attr('x', 0)
                    .attr('y', y(d.q3))
                    .attr('width', boxWidth)
                    .attr('height', y(d.q1) - y(d.q3))
                    .attr('fill', this.colors.conditions(d.condition))
                    .attr('stroke', '#333')
                    .attr('opacity', 0.7)
                    .style('cursor', 'pointer')
                    .on('mouseover', (event) => {
                        this.tooltip.transition().duration(200).style('opacity', 0.9);
                        this.tooltip.html(`
                            <strong>${d.condition}</strong><br/>
                            Median: $${d.median.toLocaleString(undefined, {maximumFractionDigits: 0})}<br/>
                            Mean: $${d.mean.toLocaleString(undefined, {maximumFractionDigits: 0})}<br/>
                            Q1: $${d.q1.toLocaleString(undefined, {maximumFractionDigits: 0})}<br/>
                            Q3: $${d.q3.toLocaleString(undefined, {maximumFractionDigits: 0})}
                        `)
                        .style('left', (event.pageX + 10) + 'px')
                        .style('top', (event.pageY - 28) + 'px');
                    })
                    .on('mouseout', () => {
                        this.tooltip.transition().duration(500).style('opacity', 0);
                    });

                // Median line
                boxG.append('line')
                    .attr('x1', 0)
                    .attr('x2', boxWidth)
                    .attr('y1', y(d.median))
                    .attr('y2', y(d.median))
                    .attr('stroke', '#333')
                    .attr('stroke-width', 2);

                // Whisker caps
                [d.min, d.max].forEach(val => {
                    boxG.append('line')
                        .attr('x1', boxWidth * 0.25)
                        .attr('x2', boxWidth * 0.75)
                        .attr('y1', y(val))
                        .attr('y2', y(val))
                        .attr('stroke', '#333');
                });
            });

            // Axes
            g.append('g')
                .attr('transform', `translate(0, ${height})`)
                .call(d3.axisBottom(x))
                .selectAll('text')
                .attr('transform', 'rotate(-45)')
                .style('text-anchor', 'end')
                .attr('font-size', '10px');

            g.append('g')
                .call(d3.axisLeft(y).tickFormat(d => `$${d/1000}K`));

            svg.append('text')
                .attr('x', (width + margin.left + margin.right) / 2)
                .attr('y', 20)
                .attr('text-anchor', 'middle')
                .attr('font-size', '14px')
                .attr('font-weight', 'bold')
                .text('Billing Amount by Medical Condition');
        }

        // Y-axis label
        g.append('text')
            .attr('transform', 'rotate(-90)')
            .attr('y', -60)
            .attr('x', -height / 2)
            .attr('text-anchor', 'middle')
            .attr('font-size', '12px')
            .text(type === 'histogram' ? 'Number of Patients' : 'Billing Amount ($)');
    }

    // 4. Patient Demographics - Single view based on type
    createDemographicsChart(containerId, type = 'age') {
        const container = d3.select(containerId);
        container.selectAll('*').remove();

        const width = container.node().clientWidth || 400;
        const height = 350;

        const svg = container.append('svg')
            .attr('width', width)
            .attr('height', height);

        if (type === 'age') {
            this.createAgeDistributionFull(svg, width, height);
        } else if (type === 'gender') {
            this.createGenderPieFull(svg, width, height);
        } else if (type === 'blood') {
            this.createBloodTypeFull(svg, width, height);
        }
    }

    createAgeDistributionFull(svg, width, height) {
        const margin = { top: 40, right: 30, bottom: 60, left: 60 };
        const chartWidth = width - margin.left - margin.right;
        const chartHeight = height - margin.top - margin.bottom;

        const g = svg.append('g')
            .attr('transform', `translate(${margin.left}, ${margin.top})`);

        // Age group counts
        const ageGroups = ['0-18', '19-40', '41-65', '65+'];
        const ageCounts = ageGroups.map(group => ({
            group,
            count: this.data.filter(d => d.ageGroup === group).length
        }));

        const xScale = d3.scaleBand()
            .domain(ageGroups)
            .range([0, chartWidth])
            .padding(0.3);

        const yScale = d3.scaleLinear()
            .domain([0, d3.max(ageCounts, d => d.count)])
            .nice()
            .range([chartHeight, 0]);

        g.selectAll('.bar')
            .data(ageCounts)
            .enter()
            .append('rect')
            .attr('x', d => xScale(d.group))
            .attr('y', d => yScale(d.count))
            .attr('width', xScale.bandwidth())
            .attr('height', d => chartHeight - yScale(d.count))
            .attr('fill', (d, i) => this.colors.ageGroups(i))
            .style('cursor', 'pointer')
            .on('mouseover', (event, d) => {
                const percent = ((d.count / this.data.length) * 100).toFixed(1);
                this.tooltip.transition().duration(200).style('opacity', 0.9);
                this.tooltip.html(`<strong>Age: ${d.group}</strong><br/>Count: ${d.count.toLocaleString()}<br/>Percentage: ${percent}%`)
                    .style('left', (event.pageX + 10) + 'px')
                    .style('top', (event.pageY - 28) + 'px');
            })
            .on('mouseout', () => this.tooltip.transition().duration(500).style('opacity', 0));

        // Value labels
        g.selectAll('.label')
            .data(ageCounts)
            .enter()
            .append('text')
            .attr('x', d => xScale(d.group) + xScale.bandwidth() / 2)
            .attr('y', d => yScale(d.count) - 5)
            .attr('text-anchor', 'middle')
            .attr('font-size', '11px')
            .attr('font-weight', 'bold')
            .text(d => d.count.toLocaleString());

        g.append('g')
            .attr('transform', `translate(0, ${chartHeight})`)
            .call(d3.axisBottom(xScale));

        g.append('g').call(d3.axisLeft(yScale).ticks(6));

        svg.append('text')
            .attr('x', width / 2)
            .attr('y', 20)
            .attr('text-anchor', 'middle')
            .attr('font-size', '14px')
            .attr('font-weight', 'bold')
            .text('Age Distribution');
    }

    createGenderPieFull(svg, width, height) {
        const radius = Math.min(width, height) / 2 - 60;
        
        const g = svg.append('g')
            .attr('transform', `translate(${width/2}, ${height/2 + 10})`);

        const genderCounts = d3.rollup(this.data, v => v.length, d => d.gender);
        const pieData = Array.from(genderCounts, ([key, value]) => ({ label: key, value }));

        const pie = d3.pie().value(d => d.value).sort(null);
        const arc = d3.arc().innerRadius(radius * 0.4).outerRadius(radius);

        const colors = { 'Male': '#3498db', 'Female': '#e74c3c', 'Unknown': '#95a5a6' };

        g.selectAll('.arc')
            .data(pie(pieData))
            .enter()
            .append('path')
            .attr('d', arc)
            .attr('fill', d => colors[d.data.label] || '#999')
            .attr('stroke', 'white')
            .attr('stroke-width', 2)
            .style('cursor', 'pointer')
            .on('mouseover', (event, d) => {
                const percent = ((d.data.value / this.data.length) * 100).toFixed(1);
                this.tooltip.transition().duration(200).style('opacity', 0.9);
                this.tooltip.html(`<strong>${d.data.label}</strong><br/>Count: ${d.data.value.toLocaleString()}<br/>Percentage: ${percent}%`)
                    .style('left', (event.pageX + 10) + 'px')
                    .style('top', (event.pageY - 28) + 'px');
            })
            .on('mouseout', () => this.tooltip.transition().duration(500).style('opacity', 0));

        // Labels
        g.selectAll('text')
            .data(pie(pieData))
            .enter()
            .append('text')
            .attr('transform', d => `translate(${arc.centroid(d)})`)
            .attr('text-anchor', 'middle')
            .attr('font-size', '12px')
            .attr('fill', 'white')
            .attr('font-weight', 'bold')
            .text(d => d.data.label);

        // Legend
        const legend = svg.append('g')
            .attr('transform', `translate(${width - 80}, 40)`);

        pieData.forEach((d, i) => {
            const row = legend.append('g').attr('transform', `translate(0, ${i * 22})`);
            row.append('rect').attr('width', 14).attr('height', 14).attr('fill', colors[d.label] || '#999');
            row.append('text').attr('x', 18).attr('y', 11).attr('font-size', '11px').text(`${d.label}: ${d.value.toLocaleString()}`);
        });

        svg.append('text')
            .attr('x', width / 2)
            .attr('y', 20)
            .attr('text-anchor', 'middle')
            .attr('font-size', '14px')
            .attr('font-weight', 'bold')
            .text('Gender Distribution');
    }

    createBloodTypeFull(svg, width, height) {
        const margin = { top: 40, right: 30, bottom: 60, left: 60 };
        const chartWidth = width - margin.left - margin.right;
        const chartHeight = height - margin.top - margin.bottom;

        const g = svg.append('g')
            .attr('transform', `translate(${margin.left}, ${margin.top})`);

        const bloodCounts = Array.from(
            d3.rollup(this.data, v => v.length, d => d.bloodType),
            ([bloodType, count]) => ({ bloodType, count })
        ).sort((a, b) => b.count - a.count);

        const colorScale = d3.scaleOrdinal(d3.schemeSet2);

        const x = d3.scaleBand()
            .domain(bloodCounts.map(d => d.bloodType))
            .range([0, chartWidth])
            .padding(0.3);

        const y = d3.scaleLinear()
            .domain([0, d3.max(bloodCounts, d => d.count)])
            .nice()
            .range([chartHeight, 0]);

        g.selectAll('rect')
            .data(bloodCounts)
            .enter()
            .append('rect')
            .attr('x', d => x(d.bloodType))
            .attr('y', d => y(d.count))
            .attr('width', x.bandwidth())
            .attr('height', d => chartHeight - y(d.count))
            .attr('fill', (d, i) => colorScale(i))
            .style('cursor', 'pointer')
            .on('mouseover', (event, d) => {
                const pct = ((d.count / this.data.length) * 100).toFixed(1);
                this.tooltip.transition().duration(200).style('opacity', 0.9);
                this.tooltip.html(`<strong>${d.bloodType}</strong><br/>Count: ${d.count.toLocaleString()}<br/>${pct}%`)
                    .style('left', (event.pageX + 10) + 'px')
                    .style('top', (event.pageY - 28) + 'px');
            })
            .on('mouseout', () => this.tooltip.transition().duration(500).style('opacity', 0));

        // Value labels
        g.selectAll('.label')
            .data(bloodCounts)
            .enter()
            .append('text')
            .attr('x', d => x(d.bloodType) + x.bandwidth() / 2)
            .attr('y', d => y(d.count) - 5)
            .attr('text-anchor', 'middle')
            .attr('font-size', '10px')
            .attr('font-weight', 'bold')
            .text(d => d.count.toLocaleString());

        g.append('g').attr('transform', `translate(0, ${chartHeight})`).call(d3.axisBottom(x));
        g.append('g').call(d3.axisLeft(y).ticks(6));

        svg.append('text')
            .attr('x', width / 2)
            .attr('y', 20)
            .attr('text-anchor', 'middle')
            .attr('font-size', '14px')
            .attr('font-weight', 'bold')
            .text('Blood Type Distribution');
    }

    // Keep old multi-panel methods for backward compatibility
    createDemographicsChartLegacy(containerId) {
        const container = d3.select(containerId);
        container.selectAll('*').remove();

        const width = container.node().clientWidth || 800;
        const height = 400;

        const svg = container.append('svg')
            .attr('width', width)
            .attr('height', height);

        // Create three sub-charts
        this.createAgeDistribution(svg, 0, 0, width / 3, height);
        this.createGenderPie(svg, width / 3, 0, width / 3, height);
        this.createAdmissionTypeBar(svg, 2 * width / 3, 0, width / 3, height);
    }

    createAgeDistribution(svg, x, y, width, height) {
        const margin = { top: 40, right: 20, bottom: 60, left: 50 };
        const chartWidth = width - margin.left - margin.right;
        const chartHeight = height - margin.top - margin.bottom;

        const g = svg.append('g')
            .attr('transform', `translate(${x + margin.left}, ${y + margin.top})`);

        // Age group counts
        const ageGroups = ['0-18', '19-40', '41-65', '65+'];
        const ageCounts = ageGroups.map(group => ({
            group,
            count: this.data.filter(d => d.ageGroup === group).length
        }));

        const xScale = d3.scaleBand()
            .domain(ageGroups)
            .range([0, chartWidth])
            .padding(0.2);

        const yScale = d3.scaleLinear()
            .domain([0, d3.max(ageCounts, d => d.count)])
            .nice()
            .range([chartHeight, 0]);

        g.selectAll('.bar')
            .data(ageCounts)
            .enter()
            .append('rect')
            .attr('class', 'bar')
            .attr('x', d => xScale(d.group))
            .attr('y', d => yScale(d.count))
            .attr('width', xScale.bandwidth())
            .attr('height', d => chartHeight - yScale(d.count))
            .attr('fill', (d, i) => this.colors.ageGroups(i))
            .style('cursor', 'pointer')
            .on('mouseover', (event, d) => {
                const percent = ((d.count / this.data.length) * 100).toFixed(1);
                this.tooltip.transition().duration(200).style('opacity', 0.9);
                this.tooltip.html(`
                    <strong>Age:  ${d.group}</strong><br/>
                    Count: ${d.count.toLocaleString()}<br/>
                    Percentage: ${percent}%
                `)
                .style('left', (event.pageX + 10) + 'px')
                .style('top', (event.pageY - 28) + 'px');
            })
            .on('mouseout', () => {
                this.tooltip.transition().duration(500).style('opacity', 0);
            });

        // Value labels on bars
        g.selectAll('.label')
            .data(ageCounts)
            .enter()
            .append('text')
            .attr('x', d => xScale(d.group) + xScale.bandwidth() / 2)
            .attr('y', d => yScale(d.count) - 5)
            .attr('text-anchor', 'middle')
            .attr('font-size', '10px')
            .text(d => d.count);

        // Axes
        g.append('g')
            .attr('transform', `translate(0, ${chartHeight})`)
            .call(d3.axisBottom(xScale));

        g.append('g')
            .call(d3.axisLeft(yScale).ticks(5));

        // Title
        g.append('text')
            .attr('x', chartWidth / 2)
            .attr('y', -20)
            .attr('text-anchor', 'middle')
            .attr('font-size', '12px')
            .attr('font-weight', 'bold')
            .text('Age Distribution');
    }

    createGenderPie(svg, x, y, width, height) {
        const radius = Math.min(width, height) / 2 - 50;
        
        const g = svg.append('g')
            .attr('transform', `translate(${x + width/2}, ${y + height/2})`);

        const genderCounts = d3.rollup(this.data, v => v.length, d => d.gender);
        const pieData = Array.from(genderCounts, ([key, value]) => ({ label: key, value }));

        const pie = d3.pie().value(d => d.value);
        const arc = d3.arc().innerRadius(0).outerRadius(radius);

        const colors = { 'Male': '#3498db', 'Female': '#e74c3c', 'Unknown': '#95a5a6' };

        g.selectAll('.arc')
            .data(pie(pieData))
            .enter()
            .append('path')
            .attr('d', arc)
            .attr('fill', d => colors[d.data.label])
            .attr('stroke', 'white')
            .attr('stroke-width', 2)
            .style('cursor', 'pointer')
            .on('mouseover', (event, d) => {
                const percent = ((d.data.value / this.data.length) * 100).toFixed(1);
                this.tooltip.transition().duration(200).style('opacity', 0.9);
                this.tooltip.html(`
                    <strong>${d.data.label}</strong><br/>
                    Count: ${d.data.value.toLocaleString()}<br/>
                    Percentage: ${percent}%
                `)
                .style('left', (event.pageX + 10) + 'px')
                .style('top', (event.pageY - 28) + 'px');
            })
            .on('mouseout', () => {
                this.tooltip.transition().duration(500).style('opacity', 0);
            });

        // Labels
        g.selectAll('.label')
            .data(pie(pieData))
            .enter()
            .append('text')
            .attr('transform', d => `translate(${arc.centroid(d)})`)
            .attr('text-anchor', 'middle')
            .attr('font-size', '11px')
            .attr('fill', 'white')
            .attr('font-weight', 'bold')
            .text(d => `${d.data.label}\n${d.data.value}`);

        // Title
        svg.append('text')
            .attr('x', x + width / 2)
            .attr('y', y + 25)
            .attr('text-anchor', 'middle')
            .attr('font-size', '12px')
            .attr('font-weight', 'bold')
            .text('Gender Distribution');
    }

    createAdmissionTypeBar(svg, x, y, width, height) {
        const margin = { top: 40, right: 20, bottom: 80, left: 50 };
        const chartWidth = width - margin.left - margin.right;
        const chartHeight = height - margin.top - margin.bottom;

        const g = svg.append('g')
            .attr('transform', `translate(${x + margin.left}, ${y + margin.top})`);

        const admissionTypes = ['Emergency', 'Elective', 'Urgent'];
        const typeCounts = admissionTypes.map(type => ({
            type,
            count: this.data.filter(d => d.admissionType === type).length
        }));

        const xScale = d3.scaleBand()
            .domain(admissionTypes)
            .range([0, chartWidth])
            .padding(0.2);

        const yScale = d3.scaleLinear()
            .domain([0, d3.max(typeCounts, d => d.count)])
            .nice()
            .range([chartHeight, 0]);

        g.selectAll('.bar')
            .data(typeCounts)
            .enter()
            .append('rect')
            .attr('x', d => xScale(d.type))
            .attr('y', d => yScale(d.count))
            .attr('width', xScale.bandwidth())
            .attr('height', d => chartHeight - yScale(d.count))
            .attr('fill', d => this.colors.admissionTypes[d.type])
            .style('cursor', 'pointer')
            .on('mouseover', (event, d) => {
                this.tooltip.transition().duration(200).style('opacity', 0.9);
                this.tooltip.html(`
                    <strong>${d.type}</strong><br/>
                    Count: ${d.count.toLocaleString()}
                `)
                .style('left', (event.pageX + 10) + 'px')
                .style('top', (event.pageY - 28) + 'px');
            })
            .on('mouseout', () => {
                this.tooltip.transition().duration(500).style('opacity', 0);
            });

        // Value labels
        g.selectAll('.label')
            .data(typeCounts)
            .enter()
            .append('text')
            .attr('x', d => xScale(d.type) + xScale.bandwidth() / 2)
            .attr('y', d => yScale(d.count) - 5)
            .attr('text-anchor', 'middle')
            .attr('font-size', '10px')
            .text(d => d.count);

        // Axes
        g.append('g')
            .attr('transform', `translate(0, ${chartHeight})`)
            .call(d3.axisBottom(xScale))
            .selectAll('text')
            .attr('transform', 'rotate(-30)')
            .style('text-anchor', 'end');

        g.append('g')
            .call(d3.axisLeft(yScale).ticks(5));

        // Title
        svg.append('text')
            .attr('x', x + width / 2)
            .attr('y', y + 25)
            .attr('text-anchor', 'middle')
            .attr('font-size', '12px')
            .attr('font-weight', 'bold')
            .text('Admission Type');
    }

    // 5. Insurance Provider Analysis
    createInsuranceChart(containerId) {
        const container = d3.select(containerId);
        container.selectAll('*').remove();

        const margin = { top: 40, right: 30, bottom: 100, left: 80 };
        const width = (container.node().clientWidth || 600) - margin.left - margin.right;
        const height = 350 - margin.top - margin.bottom;

        const svg = container.append('svg')
            .attr('width', width + margin.left + margin.right)
            .attr('height', height + margin.top + margin.bottom);

        const g = svg.append('g')
            .attr('transform', `translate(${margin.left}, ${margin.top})`);

        // Aggregate by insurance
        const insuranceData = Array.from(
            d3.rollup(
                this.data,
                v => ({
                    count: v.length,
                    totalBilling: d3.sum(v, d => d.billingAmount),
                    avgBilling: d3.mean(v, d => d.billingAmount)
                }),
                d => d.insuranceProvider
            ),
            ([provider, stats]) => ({ provider, ...stats })
        ).sort((a, b) => b.totalBilling - a.totalBilling);

        const x = d3.scaleBand()
            .domain(insuranceData.map(d => d.provider))
            .range([0, width])
            .padding(0.2);

        const y = d3.scaleLinear()
            .domain([0, d3.max(insuranceData, d => d.totalBilling)])
            .nice()
            .range([height, 0]);

        g.selectAll('.bar')
            .data(insuranceData)
            .enter()
            .append('rect')
            .attr('x', d => x(d.provider))
            .attr('y', d => y(d.totalBilling))
            .attr('width', x.bandwidth())
            .attr('height', d => height - y(d.totalBilling))
            .attr('fill', '#3498db')
            .style('cursor', 'pointer')
            .on('mouseover', (event, d) => {
                this.tooltip.transition().duration(200).style('opacity', 0.9);
                this.tooltip.html(`
                    <strong>${d.provider}</strong><br/>
                    Patients: ${d.count.toLocaleString()}<br/>
                    Total Billing:  $${(d.totalBilling/1000000).toFixed(2)}M<br/>
                    Avg Billing: $${d.avgBilling.toLocaleString(undefined, {maximumFractionDigits: 0})}
                `)
                .style('left', (event.pageX + 10) + 'px')
                .style('top', (event.pageY - 28) + 'px');
            })
            .on('mouseout', () => {
                this.tooltip.transition().duration(500).style('opacity', 0);
            });

        // Axes
        g.append('g')
            .attr('transform', `translate(0, ${height})`)
            .call(d3.axisBottom(x))
            .selectAll('text')
            .attr('transform', 'rotate(-45)')
            .style('text-anchor', 'end')
            .attr('font-size', '10px');

        g.append('g')
            .call(d3.axisLeft(y).tickFormat(d => `$${d/1000000}M`));

        g.append('text')
            .attr('transform', 'rotate(-90)')
            .attr('y', -60)
            .attr('x', -height / 2)
            .attr('text-anchor', 'middle')
            .attr('font-size', '12px')
            .text('Total Billing Amount');

        svg.append('text')
            .attr('x', (width + margin.left + margin.right) / 2)
            .attr('y', 20)
            .attr('text-anchor', 'middle')
            .attr('font-size', '14px')
            .attr('font-weight', 'bold')
            .text('Revenue by Insurance Provider');
    }

    // Blood Type Distribution Chart
    createBloodTypeChart(containerId, type = 'pie') {
        const container = d3.select(containerId);
        if (container.empty() || !container.node()) return;
        container.selectAll('*').remove();

        const bloodCounts = Array.from(
            d3.rollup(this.data, v => v.length, d => d.bloodType),
            ([bloodType, count]) => ({ bloodType, count })
        ).sort((a, b) => b.count - a.count);

        const width = container.node().clientWidth || 350;
        const height = 300;

        const svg = container.append('svg')
            .attr('width', width)
            .attr('height', height);

        if (type === 'pie') {
            const radius = Math.min(width, height) / 2 - 40;
            const g = svg.append('g')
                .attr('transform', `translate(${width/2}, ${height/2})`);

            const colorScale = d3.scaleOrdinal(d3.schemeSet2);
            const pie = d3.pie().value(d => d.count).sort(null);
            const arc = d3.arc().innerRadius(radius * 0.4).outerRadius(radius);

            g.selectAll('path')
                .data(pie(bloodCounts))
                .enter()
                .append('path')
                .attr('d', arc)
                .attr('fill', (d, i) => colorScale(i))
                .attr('stroke', 'white')
                .attr('stroke-width', 2)
                .style('cursor', 'pointer')
                .on('mouseover', (event, d) => {
                    const pct = ((d.data.count / this.data.length) * 100).toFixed(1);
                    this.tooltip.transition().duration(200).style('opacity', 0.9);
                    this.tooltip.html(`<strong>${d.data.bloodType}</strong><br/>Count: ${d.data.count.toLocaleString()}<br/>${pct}%`)
                        .style('left', (event.pageX + 10) + 'px')
                        .style('top', (event.pageY - 28) + 'px');
                })
                .on('mouseout', () => this.tooltip.transition().duration(500).style('opacity', 0));

            // Labels
            g.selectAll('text')
                .data(pie(bloodCounts))
                .enter()
                .append('text')
                .attr('transform', d => `translate(${arc.centroid(d)})`)
                .attr('text-anchor', 'middle')
                .attr('font-size', '10px')
                .attr('fill', '#333')
                .text(d => d.data.bloodType);
        } else {
            const margin = { top: 40, right: 20, bottom: 60, left: 50 };
            const chartWidth = width - margin.left - margin.right;
            const chartHeight = height - margin.top - margin.bottom;

            const g = svg.append('g').attr('transform', `translate(${margin.left}, ${margin.top})`);
            const colorScale = d3.scaleOrdinal(d3.schemeSet2);

            const x = d3.scaleBand()
                .domain(bloodCounts.map(d => d.bloodType))
                .range([0, chartWidth])
                .padding(0.2);

            const y = d3.scaleLinear()
                .domain([0, d3.max(bloodCounts, d => d.count)])
                .nice()
                .range([chartHeight, 0]);

            g.selectAll('rect')
                .data(bloodCounts)
                .enter()
                .append('rect')
                .attr('x', d => x(d.bloodType))
                .attr('y', d => y(d.count))
                .attr('width', x.bandwidth())
                .attr('height', d => chartHeight - y(d.count))
                .attr('fill', (d, i) => colorScale(i))
                .style('cursor', 'pointer')
                .on('mouseover', (event, d) => {
                    this.tooltip.transition().duration(200).style('opacity', 0.9);
                    this.tooltip.html(`<strong>${d.bloodType}</strong><br/>Count: ${d.count.toLocaleString()}`)
                        .style('left', (event.pageX + 10) + 'px')
                        .style('top', (event.pageY - 28) + 'px');
                })
                .on('mouseout', () => this.tooltip.transition().duration(500).style('opacity', 0));

            g.append('g').attr('transform', `translate(0, ${chartHeight})`).call(d3.axisBottom(x));
            g.append('g').call(d3.axisLeft(y));
        }

        svg.append('text')
            .attr('x', width / 2)
            .attr('y', 20)
            .attr('text-anchor', 'middle')
            .attr('font-size', '14px')
            .attr('font-weight', 'bold')
            .text('Blood Type Distribution');
    }

    // Medication Analysis Chart
    createMedicationChart(containerId, type = 'bar') {
        const container = d3.select(containerId);
        if (container.empty() || !container.node()) return;
        container.selectAll('*').remove();

        const width = container.node().clientWidth || 350;
        const height = 300;
        const margin = { top: 40, right: 20, bottom: 80, left: 50 };
        const chartWidth = width - margin.left - margin.right;
        const chartHeight = height - margin.top - margin.bottom;

        const svg = container.append('svg')
            .attr('width', width)
            .attr('height', height);
        const g = svg.append('g').attr('transform', `translate(${margin.left}, ${margin.top})`);

        if (type === 'bar') {
            const medCounts = Array.from(
                d3.rollup(this.data, v => v.length, d => d.medication),
                ([medication, count]) => ({ medication, count })
            ).sort((a, b) => b.count - a.count).slice(0, 10);

            const x = d3.scaleBand()
                .domain(medCounts.map(d => d.medication))
                .range([0, chartWidth])
                .padding(0.2);

            const y = d3.scaleLinear()
                .domain([0, d3.max(medCounts, d => d.count)])
                .nice()
                .range([chartHeight, 0]);

            g.selectAll('rect')
                .data(medCounts)
                .enter()
                .append('rect')
                .attr('x', d => x(d.medication))
                .attr('y', d => y(d.count))
                .attr('width', x.bandwidth())
                .attr('height', d => chartHeight - y(d.count))
                .attr('fill', '#9b59b6')
                .style('cursor', 'pointer')
                .on('mouseover', (event, d) => {
                    this.tooltip.transition().duration(200).style('opacity', 0.9);
                    this.tooltip.html(`<strong>${d.medication}</strong><br/>Prescriptions: ${d.count.toLocaleString()}`)
                        .style('left', (event.pageX + 10) + 'px')
                        .style('top', (event.pageY - 28) + 'px');
                })
                .on('mouseout', () => this.tooltip.transition().duration(500).style('opacity', 0));

            g.append('g')
                .attr('transform', `translate(0, ${chartHeight})`)
                .call(d3.axisBottom(x))
                .selectAll('text')
                .attr('transform', 'rotate(-45)')
                .style('text-anchor', 'end')
                .attr('font-size', '9px');
            g.append('g').call(d3.axisLeft(y));
        } else {
            // Stacked by test result
            const nestedData = d3.rollup(
                this.data,
                v => v.length,
                d => d.medication,
                d => d.testResults
            );
            const medications = Array.from(new Set(this.data.map(d => d.medication)));
            const testResults = ['Normal', 'Abnormal', 'Inconclusive'];

            const stackData = medications.map(med => {
                const obj = { medication: med };
                testResults.forEach(r => { obj[r] = nestedData.get(med)?.get(r) || 0; });
                obj.total = testResults.reduce((s, r) => s + obj[r], 0);
                return obj;
            }).sort((a, b) => b.total - a.total).slice(0, 8);

            const x = d3.scaleBand()
                .domain(stackData.map(d => d.medication))
                .range([0, chartWidth])
                .padding(0.2);

            const y = d3.scaleLinear()
                .domain([0, d3.max(stackData, d => d.total)])
                .nice()
                .range([chartHeight, 0]);

            const stack = d3.stack().keys(testResults);
            const series = stack(stackData);

            g.selectAll('.series')
                .data(series)
                .enter()
                .append('g')
                .attr('fill', d => this.colors.testResults[d.key])
                .selectAll('rect')
                .data(d => d)
                .enter()
                .append('rect')
                .attr('x', d => x(d.data.medication))
                .attr('y', d => y(d[1]))
                .attr('height', d => y(d[0]) - y(d[1]))
                .attr('width', x.bandwidth())
                .style('cursor', 'pointer')
                .on('mouseover', (event, d) => {
                    const key = d3.select(event.target.parentNode).datum().key;
                    this.tooltip.transition().duration(200).style('opacity', 0.9);
                    this.tooltip.html(`<strong>${d.data.medication}</strong><br/>${key}: ${d[1] - d[0]}`)
                        .style('left', (event.pageX + 10) + 'px')
                        .style('top', (event.pageY - 28) + 'px');
                })
                .on('mouseout', () => this.tooltip.transition().duration(500).style('opacity', 0));

            g.append('g')
                .attr('transform', `translate(0, ${chartHeight})`)
                .call(d3.axisBottom(x))
                .selectAll('text')
                .attr('transform', 'rotate(-45)')
                .style('text-anchor', 'end')
                .attr('font-size', '9px');
            g.append('g').call(d3.axisLeft(y));
        }

        svg.append('text')
            .attr('x', width / 2)
            .attr('y', 20)
            .attr('text-anchor', 'middle')
            .attr('font-size', '14px')
            .attr('font-weight', 'bold')
            .text('Medication Analysis');
    }

    // Length of Stay Chart
    createLOSChart(containerId, type = 'histogram') {
        const container = d3.select(containerId);
        if (container.empty() || !container.node()) return;
        container.selectAll('*').remove();

        const width = container.node().clientWidth || 350;
        const height = 300;
        const margin = { top: 40, right: 20, bottom: 50, left: 50 };
        const chartWidth = width - margin.left - margin.right;
        const chartHeight = height - margin.top - margin.bottom;

        const svg = container.append('svg')
            .attr('width', width)
            .attr('height', height);
        const g = svg.append('g').attr('transform', `translate(${margin.left}, ${margin.top})`);

        const losValues = this.data.map(d => d.lengthOfStay).filter(v => v != null && !isNaN(v));

        if (type === 'histogram') {
            const x = d3.scaleLinear()
                .domain([0, d3.max(losValues) || 30])
                .range([0, chartWidth]);

            const histogram = d3.histogram()
                .value(d => d)
                .domain(x.domain())
                .thresholds(x.ticks(15));

            const bins = histogram(losValues);

            const y = d3.scaleLinear()
                .domain([0, d3.max(bins, d => d.length)])
                .nice()
                .range([chartHeight, 0]);

            g.selectAll('rect')
                .data(bins)
                .enter()
                .append('rect')
                .attr('x', d => x(d.x0) + 1)
                .attr('y', d => y(d.length))
                .attr('width', d => Math.max(0, x(d.x1) - x(d.x0) - 2))
                .attr('height', d => chartHeight - y(d.length))
                .attr('fill', '#e67e22')
                .style('cursor', 'pointer')
                .on('mouseover', (event, d) => {
                    this.tooltip.transition().duration(200).style('opacity', 0.9);
                    this.tooltip.html(`<strong>${d.x0}-${d.x1} days</strong><br/>Patients: ${d.length.toLocaleString()}`)
                        .style('left', (event.pageX + 10) + 'px')
                        .style('top', (event.pageY - 28) + 'px');
                })
                .on('mouseout', () => this.tooltip.transition().duration(500).style('opacity', 0));

            g.append('g').attr('transform', `translate(0, ${chartHeight})`).call(d3.axisBottom(x).ticks(8));
            g.append('g').call(d3.axisLeft(y).ticks(6));

            g.append('text')
                .attr('x', chartWidth / 2)
                .attr('y', chartHeight + 40)
                .attr('text-anchor', 'middle')
                .attr('font-size', '11px')
                .text('Days');
        } else {
            // Box plot by condition
            const conditions = Array.from(new Set(this.data.map(d => d.medicalCondition)));
            const boxData = conditions.map(cond => {
                const vals = this.data.filter(d => d.medicalCondition === cond).map(d => d.lengthOfStay).filter(v => v != null);
                vals.sort(d3.ascending);
                return {
                    condition: cond,
                    q1: d3.quantile(vals, 0.25),
                    median: d3.quantile(vals, 0.5),
                    q3: d3.quantile(vals, 0.75),
                    min: d3.min(vals),
                    max: d3.max(vals)
                };
            });

            const x = d3.scaleBand()
                .domain(conditions)
                .range([0, chartWidth])
                .padding(0.4);

            const y = d3.scaleLinear()
                .domain([0, d3.max(boxData, d => d.max) || 30])
                .nice()
                .range([chartHeight, 0]);

            const boxWidth = x.bandwidth();

            boxData.forEach(d => {
                const cx = x(d.condition) + boxWidth / 2;
                // Whiskers
                g.append('line')
                    .attr('x1', cx).attr('x2', cx)
                    .attr('y1', y(d.min)).attr('y2', y(d.max))
                    .attr('stroke', '#666');
                // Box
                g.append('rect')
                    .attr('x', x(d.condition))
                    .attr('y', y(d.q3))
                    .attr('width', boxWidth)
                    .attr('height', y(d.q1) - y(d.q3))
                    .attr('fill', '#e67e22')
                    .attr('stroke', '#c0392b');
                // Median
                g.append('line')
                    .attr('x1', x(d.condition)).attr('x2', x(d.condition) + boxWidth)
                    .attr('y1', y(d.median)).attr('y2', y(d.median))
                    .attr('stroke', '#c0392b')
                    .attr('stroke-width', 2);
            });

            g.append('g')
                .attr('transform', `translate(0, ${chartHeight})`)
                .call(d3.axisBottom(x))
                .selectAll('text')
                .attr('transform', 'rotate(-30)')
                .style('text-anchor', 'end')
                .attr('font-size', '9px');
            g.append('g').call(d3.axisLeft(y));
        }

        svg.append('text')
            .attr('x', width / 2)
            .attr('y', 20)
            .attr('text-anchor', 'middle')
            .attr('font-size', '14px')
            .attr('font-weight', 'bold')
            .text('Length of Stay Analysis');
    }

    // Admission Type Chart
    createAdmissionChart(containerId, type = 'pie') {
        const container = d3.select(containerId);
        if (container.empty() || !container.node()) return;
        container.selectAll('*').remove();

        const width = container.node().clientWidth || 350;
        const height = 300;

        const svg = container.append('svg')
            .attr('width', width)
            .attr('height', height);

        if (type === 'pie') {
            const admissionCounts = Array.from(
                d3.rollup(this.data, v => v.length, d => d.admissionType),
                ([admissionType, count]) => ({ admissionType, count })
            );

            const radius = Math.min(width, height) / 2 - 40;
            const g = svg.append('g').attr('transform', `translate(${width/2}, ${height/2})`);

            const pie = d3.pie().value(d => d.count).sort(null);
            const arc = d3.arc().innerRadius(0).outerRadius(radius);

            g.selectAll('path')
                .data(pie(admissionCounts))
                .enter()
                .append('path')
                .attr('d', arc)
                .attr('fill', d => this.colors.admissionTypes[d.data.admissionType] || '#999')
                .attr('stroke', 'white')
                .attr('stroke-width', 2)
                .style('cursor', 'pointer')
                .on('mouseover', (event, d) => {
                    const pct = ((d.data.count / this.data.length) * 100).toFixed(1);
                    this.tooltip.transition().duration(200).style('opacity', 0.9);
                    this.tooltip.html(`<strong>${d.data.admissionType}</strong><br/>Count: ${d.data.count.toLocaleString()}<br/>${pct}%`)
                        .style('left', (event.pageX + 10) + 'px')
                        .style('top', (event.pageY - 28) + 'px');
                })
                .on('mouseout', () => this.tooltip.transition().duration(500).style('opacity', 0));

            // Labels
            g.selectAll('text')
                .data(pie(admissionCounts))
                .enter()
                .append('text')
                .attr('transform', d => `translate(${arc.centroid(d)})`)
                .attr('text-anchor', 'middle')
                .attr('font-size', '11px')
                .attr('fill', 'white')
                .attr('font-weight', 'bold')
                .text(d => d.data.admissionType);
        } else {
            // Stacked by test result
            const margin = { top: 40, right: 20, bottom: 60, left: 50 };
            const chartWidth = width - margin.left - margin.right;
            const chartHeight = height - margin.top - margin.bottom;

            const g = svg.append('g').attr('transform', `translate(${margin.left}, ${margin.top})`);

            const nestedData = d3.rollup(
                this.data,
                v => v.length,
                d => d.admissionType,
                d => d.testResults
            );
            const admTypes = Array.from(new Set(this.data.map(d => d.admissionType)));
            const testResults = ['Normal', 'Abnormal', 'Inconclusive'];

            const stackData = admTypes.map(adm => {
                const obj = { admissionType: adm };
                testResults.forEach(r => { obj[r] = nestedData.get(adm)?.get(r) || 0; });
                obj.total = testResults.reduce((s, r) => s + obj[r], 0);
                return obj;
            });

            const x = d3.scaleBand()
                .domain(stackData.map(d => d.admissionType))
                .range([0, chartWidth])
                .padding(0.3);

            const y = d3.scaleLinear()
                .domain([0, d3.max(stackData, d => d.total)])
                .nice()
                .range([chartHeight, 0]);

            const stack = d3.stack().keys(testResults);
            const series = stack(stackData);

            g.selectAll('.series')
                .data(series)
                .enter()
                .append('g')
                .attr('fill', d => this.colors.testResults[d.key])
                .selectAll('rect')
                .data(d => d)
                .enter()
                .append('rect')
                .attr('x', d => x(d.data.admissionType))
                .attr('y', d => y(d[1]))
                .attr('height', d => y(d[0]) - y(d[1]))
                .attr('width', x.bandwidth())
                .style('cursor', 'pointer')
                .on('mouseover', (event, d) => {
                    const key = d3.select(event.target.parentNode).datum().key;
                    this.tooltip.transition().duration(200).style('opacity', 0.9);
                    this.tooltip.html(`<strong>${d.data.admissionType}</strong><br/>${key}: ${d[1] - d[0]}`)
                        .style('left', (event.pageX + 10) + 'px')
                        .style('top', (event.pageY - 28) + 'px');
                })
                .on('mouseout', () => this.tooltip.transition().duration(500).style('opacity', 0));

            g.append('g').attr('transform', `translate(0, ${chartHeight})`).call(d3.axisBottom(x));
            g.append('g').call(d3.axisLeft(y));
        }

        svg.append('text')
            .attr('x', width / 2)
            .attr('y', 20)
            .attr('text-anchor', 'middle')
            .attr('font-size', '14px')
            .attr('font-weight', 'bold')
            .text('Admission Type Analysis');
    }

    // Update all charts with filtered data
    updateCharts(filteredData) {
        this.data = filteredData;
        this.createTestResultsChart('#testResultsChart');
        this.createConditionTestResultsChart('#conditionsChart');
        this.createBillingAnalysisChart('#billingChart');
        this.createDemographicsChart('#demographicsChart');
        this.createInsuranceChart('#insuranceChart');
        this.createBloodTypeChart('#bloodTypeChart');
        this.createMedicationChart('#medicationChart');
        this.createLOSChart('#losChart');
        this.createAdmissionChart('#admissionChart');
        if (typeof this.createTemporalChart === 'function') {
            this.createTemporalChart('#temporalChart');
        }
    }

    // Filter by test result (for interactivity)
    filterByTestResult(result) {
        if (window.dashboardApp) {
            window.dashboardApp.applyFilter('testResults', result);
        }
    }
}

window.HealthcareCharts = HealthcareCharts;