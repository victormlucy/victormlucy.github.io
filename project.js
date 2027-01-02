(() => {
    const chartContainers = [...document.querySelectorAll("[data-chart-spec]")];

    function addLineHover(spec) {
        const { mark, encoding, ...base } = spec;
        const { x, y, tooltip } = encoding;

        return {
            ...base,
            layer: [
                { mark, encoding },
                {
                    transform: [{ aggregate: [], groupby: [x.field] }],
                    mark: { type: "rule", color: "#6b625b", interactive: false, aria: false },
                    encoding: {
                        x,
                        opacity: {
                            condition: { param: "lineHover", empty: false, value: 0.7 },
                            value: 0
                        }
                    }
                },
                {
                    params: [{
                        name: "lineHover",
                        select: {
                            type: "point",
                            fields: [x.field],
                            nearest: true,
                            on: "pointerover",
                            clear: "pointerout"
                        }
                    }],
                    mark: { type: "point", opacity: 0, aria: false },
                    encoding: { x, y, tooltip }
                }
            ]
        };
    }

    function addBenefitControls(container, view) {
        let householdSize = 1;
        let individualThreshold = 93454;

        const controls = document.createElement("div");
        controls.className = "project-chart-controls";

        const modeGroup = document.createElement("fieldset");
        modeGroup.className = "benefit-mode";
        const modeLegend = document.createElement("legend");
        modeLegend.textContent = "Calculation basis";
        modeGroup.append(modeLegend);

        const modes = [
            { label: "Individual", size: 1 },
            { label: "Household", size: 2 }
        ];
        const modeInputs = modes.map(({ label, size }, index) => {
            const option = document.createElement("label");
            option.className = "benefit-mode-option";
            const input = document.createElement("input");
            input.type = "radio";
            input.name = "oas-calculation-basis";
            input.value = String(size);
            input.checked = index === 0;
            const text = document.createElement("span");
            text.textContent = label;
            option.append(input, text);
            modeGroup.append(option);

            input.addEventListener("change", () => {
                if (!input.checked) return;
                householdSize = size;
                updateThresholdControls();
                view.signal("householdSize", householdSize)
                    .signal("clawbackThreshold", individualThreshold * householdSize)
                    .run();
            });
            return input;
        });

        const thresholdGroup = document.createElement("div");
        thresholdGroup.className = "benefit-control";
        const thresholdLabel = document.createElement("label");
        thresholdLabel.htmlFor = "oas-clawback-threshold";
        thresholdLabel.textContent = "Clawback threshold (CAD)";
        const thresholdInputs = document.createElement("div");
        thresholdInputs.className = "benefit-control-inputs";

        const thresholdRange = document.createElement("input");
        thresholdRange.id = "oas-clawback-threshold";
        thresholdRange.type = "range";
        thresholdRange.min = "0";
        thresholdRange.setAttribute("aria-label", "Clawback threshold slider");

        const thresholdNumber = document.createElement("input");
        thresholdNumber.type = "number";
        thresholdNumber.min = "0";
        thresholdNumber.step = "1";
        thresholdNumber.setAttribute("aria-label", "Enter clawback threshold in Canadian dollars");

        thresholdInputs.append(thresholdRange, thresholdNumber);
        thresholdGroup.append(thresholdLabel, thresholdInputs);

        function updateThresholdControls() {
            const threshold = individualThreshold * householdSize;
            const maxThreshold = 150000 * householdSize;
            thresholdRange.max = String(maxThreshold);
            thresholdRange.step = String(householdSize);
            thresholdRange.value = String(threshold);
            thresholdNumber.max = String(maxThreshold);
            thresholdNumber.step = String(householdSize);
            thresholdNumber.value = String(threshold);
        }

        function setThreshold(value) {
            if (value === "" || !Number.isFinite(Number(value))) return;
            const maxThreshold = 150000 * householdSize;
            const threshold = Math.min(
                maxThreshold,
                Math.max(0, Math.round(Number(value) / householdSize) * householdSize)
            );
            individualThreshold = threshold / householdSize;
            updateThresholdControls();
            view.signal("clawbackThreshold", threshold).run();
        }

        thresholdRange.addEventListener("input", () => setThreshold(thresholdRange.value));
        thresholdNumber.addEventListener("change", () => setThreshold(thresholdNumber.value));

        const rateGroup = document.createElement("div");
        rateGroup.className = "benefit-control";
        const rateLabel = document.createElement("label");
        rateLabel.htmlFor = "oas-clawback-rate";
        rateLabel.textContent = "Clawback rate (%)";
        const rateInputs = document.createElement("div");
        rateInputs.className = "benefit-control-inputs";

        const rateRange = document.createElement("input");
        rateRange.id = "oas-clawback-rate";
        rateRange.type = "range";
        rateRange.min = "15";
        rateRange.max = "45";
        rateRange.step = "1";
        rateRange.value = "15";
        rateRange.setAttribute("aria-label", "Clawback rate");

        const rateOutput = document.createElement("output");
        rateOutput.htmlFor = rateRange.id;
        rateOutput.textContent = "15%";
        rateInputs.append(rateRange, rateOutput);
        rateGroup.append(rateLabel, rateInputs);
        rateRange.addEventListener("input", () => {
            rateOutput.textContent = `${rateRange.value}%`;
            view.signal("clawbackRate", Number(rateRange.value)).run();
        });

        const resetButton = document.createElement("button");
        resetButton.type = "button";
        resetButton.className = "button benefit-default";
        resetButton.textContent = "Set to default";
        resetButton.addEventListener("click", () => {
            individualThreshold = 93454;
            householdSize = 1;
            modeInputs[0].checked = true;
            rateRange.value = "15";
            rateOutput.textContent = "15%";
            updateThresholdControls();
            view.signal("householdSize", householdSize)
                .signal("clawbackThreshold", individualThreshold)
                .signal("clawbackRate", 15)
                .run();
        });

        updateThresholdControls();
        controls.append(modeGroup, thresholdGroup, rateGroup, resetButton);
        container.append(controls);
    }

    async function renderChart(container) {
        const response = await fetch(container.dataset.chartSpec);
        if (!response.ok) {
            throw new Error(`Could not load ${container.dataset.chartSpec}: ${response.status}`);
        }

        let spec = await response.json();

        if (container.dataset.chartSpec.endsWith("oas-benefit-by-income.json")) {
            spec.data.values = Array.from({ length: 221 }, (_, index) => ({ income: index * 2000 }));
            spec.params.forEach((parameter) => {
                delete parameter.bind;
            });
        }

        if (spec.mark?.type === "line") {
            spec = addLineHover(spec);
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
        const result = await vegaEmbed(container, spec, { actions: true, renderer: "svg" });
        if (container.dataset.chartSpec.endsWith("oas-benefit-by-income.json")) {
            addBenefitControls(container, result.view);
        }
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
