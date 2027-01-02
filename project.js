(() => {
    const chartContainers = [...document.querySelectorAll("[data-chart-spec]")];

    async function renderChart(container) {
        const response = await fetch(container.dataset.chartSpec);
        if (!response.ok) {
            throw new Error(`Could not load ${container.dataset.chartSpec}: ${response.status}`);
        }

        const spec = await response.json();
        const incomes = Array.from({ length: 101 }, (_, index) => ({ income: index * 2000 }));

        if (container.dataset.chartSpec.endsWith("oas-benefit-by-income.json")) {
            spec.data.values = incomes;
        } else if (container.dataset.chartSpec.endsWith("oas-rate-scenarios.json")) {
            spec.data.values = incomes.flatMap(({ income }) =>
                [15, 20, 25].map((rate) => ({ income, rate }))
            );
        }

        spec.width = Math.max(220, Math.floor(container.clientWidth - 32));
        spec.config = {
            ...spec.config,
            view: { stroke: null },
            axis: {
                ...spec.config?.axis,
                domainColor: "#eadfd5",
                gridColor: "#eadfd5",
                labelColor: "#6b625b",
                titleColor: "#28221e",
                labelFont: "Avenir Next, Avenir, Arial, sans-serif",
                titleFont: "Avenir Next, Avenir, Arial, sans-serif"
            },
            legend: {
                ...spec.config?.legend,
                labelColor: "#28221e",
                titleColor: "#28221e",
                labelFont: "Avenir Next, Avenir, Arial, sans-serif",
                titleFont: "Avenir Next, Avenir, Arial, sans-serif"
            }
        };

        container.replaceChildren();
        await vegaEmbed(container, spec, { actions: true, renderer: "svg" });
    }

    function showChartError(container, error) {
        const status = document.createElement("p");
        status.className = "chart-error";
        status.setAttribute("role", "alert");
        status.textContent = `This chart could not be loaded. Open the linked specification: ${container.dataset.chartSpec}`;
        container.replaceChildren(status);
        console.error(`Could not render ${container.dataset.chartSpec}.`, error);
    }

    chartContainers.forEach((container) => {
        renderChart(container).catch((error) => showChartError(container, error));
    });
})();
