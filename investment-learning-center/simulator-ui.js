(() => {
  const simulator = document.querySelector("[data-simulator]");
  if (!simulator) return;

  const uiStorageKey = "finance-tools-simulator-ui";
  const pathConfig = {
    car: { label: "Buy First Car", goal: "Compact Car" },
    home: { label: "Buy First Home", goal: "Starter Apartment" },
    freedom: { label: "Financial Freedom" },
    wealth: { label: "Wealth Builder", goal: "First $100,000" }
  };
  let preferences = {};
  try {
    preferences = JSON.parse(localStorage.getItem(uiStorageKey) || "{}") || {};
  } catch (error) {
    console.warn("Simulator display preferences could not be loaded.", error);
  }
  let selectedPath = Object.hasOwn(pathConfig, preferences.goalPath) ? preferences.goalPath : "";
  let beginnerMode = preferences.beginnerMode !== false;
  const savePreferences = () => {
    try {
      localStorage.setItem(uiStorageKey, JSON.stringify({ goalPath: selectedPath, beginnerMode }));
    } catch (error) {
      console.warn("Simulator display preferences could not be saved.", error);
    }
  };
  const amountFrom = (selector) => {
    const text = simulator.querySelector(selector)?.textContent || "";
    const amount = Number(text.replace(/[^0-9.-]/g, ""));
    return Number.isFinite(amount) ? amount : 0;
  };
  const goalProgress = (goalName) => {
    const card = [...simulator.querySelectorAll("[data-goals-dashboard] .goal-card")]
      .find((item) => item.querySelector("strong")?.textContent.trim() === goalName);
    return card?.querySelector("progress")?.value || 0;
  };
  const progressForPath = (path) => {
    if (path === "freedom") return Math.min(100, amountFrom("[data-freedom-progress]"));
    return goalProgress(pathConfig[path].goal);
  };
  const renderGoalPath = () => {
    simulator.querySelectorAll("[data-goal-path]").forEach((button) => {
      const path = button.dataset.goalPath;
      const progress = progressForPath(path);
      button.setAttribute("aria-pressed", String(path === selectedPath));
      button.classList.toggle("selected", path === selectedPath);
      button.querySelector("progress").value = progress;
      button.querySelector(".goal-path-progress").textContent = `${Math.round(progress)}% complete`;
    });
    const goal = simulator.querySelector("[data-current-goal]");
    const progress = simulator.querySelector("[data-current-goal-progress]");
    if (!selectedPath) {
      goal.textContent = "Choose a path";
      progress.textContent = "Select a path to focus your dashboard.";
      return;
    }
    const value = progressForPath(selectedPath);
    goal.textContent = pathConfig[selectedPath].label;
    progress.textContent = `${Math.round(value)}% complete · ${value >= 100 ? "Goal reached" : "Keep building toward it"}`;
  };
  const renderOnboarding = () => {
    const investmentMade = simulator.querySelector("[data-holdings-rows] tr") ||
      simulator.querySelector("[data-asset-holdings] .asset-holding-card");
    const investedCategories = ["stocks", "bonds", "property", "businesses", "alternatives"]
      .filter((category) => amountFrom(`[data-allocation-value="${category}"]`) > 0);
    const completed = {
      emergency: amountFrom("[data-emergency-balance]") >= 12000,
      invest: Boolean(investmentMade),
      diversify: investedCategories.length >= 2,
      income: amountFrom("[data-passive-income]") > 0,
      freedom: amountFrom("[data-freedom-progress]") > 0 || selectedPath === "freedom"
    };
    const entries = [...simulator.querySelectorAll("[data-onboarding-step]")];
    let firstIncomplete = false;
    let count = 0;
    entries.forEach((entry) => {
      const done = completed[entry.dataset.onboardingStep];
      if (done) count++;
      entry.classList.toggle("complete", done);
      entry.classList.toggle("up-next", !done && !firstIncomplete);
      if (!done && !firstIncomplete) firstIncomplete = true;
      const action = entry.querySelector("a");
      action.textContent = done ? "Completed" : entry.classList.contains("up-next") ? "Start" : "View step";
    });
    simulator.querySelector("[data-onboarding-progress]").value = count;
    simulator.querySelector("[data-onboarding-count]").textContent = `${count} of 5 complete`;
  };
  const renderBeginnerMode = () => {
    simulator.classList.toggle("beginner-mode", beginnerMode);
    const toggle = simulator.querySelector("[data-beginner-toggle]");
    toggle.setAttribute("aria-pressed", String(beginnerMode));
    toggle.textContent = `Beginner mode: ${beginnerMode ? "On" : "Off"}`;
    simulator.querySelector("[data-beginner-hint]").hidden = !beginnerMode;
  };
  const render = () => {
    renderGoalPath();
    renderOnboarding();
  };

  simulator.querySelectorAll("[data-goal-path]").forEach((button) => {
    button.addEventListener("click", () => {
      selectedPath = button.dataset.goalPath;
      savePreferences();
      renderGoalPath();
    });
  });
  simulator.querySelector("[data-beginner-toggle]").addEventListener("click", () => {
    beginnerMode = !beginnerMode;
    savePreferences();
    renderBeginnerMode();
  });
  simulator.querySelectorAll(".simulator-nav a").forEach((link) => {
    link.addEventListener("click", () => {
      simulator.querySelectorAll(".simulator-nav a").forEach((item) => item.classList.toggle("active", item === link));
    });
  });

  renderBeginnerMode();
  render();
  const observer = new MutationObserver(render);
  [
    "[data-emergency-balance]",
    "[data-passive-income]",
    "[data-freedom-progress]",
    "[data-holdings-rows]",
    "[data-asset-holdings]",
    "[data-goals-dashboard]",
    "[data-allocation-value]"
  ].forEach((selector) => {
    simulator.querySelectorAll(selector).forEach((element) => observer.observe(element, {
      childList: true,
      characterData: true,
      subtree: true
    }));
  });
})();
