(() => {
  const arena = document.querySelector(".arena-path-grid");
  if (!arena) return;

  const chartSets = {
    beginner: {
      name: "Pebble Grove (fictional)",
      caption: "Gentle, invented price movements. Even small moves can be uncertain.",
      candles: [
        [100, 102, 98, 101, "A quiet opening; one candle says little."],
        [101, 103, 99, 100, "A small pullback follows. That does not establish a trend."],
        [100, 104, 99, 103, "A stronger close appears, but future prices remain unknown."],
        [103, 105, 101, 102, "The price slips despite a higher intraperiod high."],
        [102, 104, 100, 103, "A modest recovery; other explanations are possible."],
        [103, 104, 99, 100, "A fictional supply delay unsettles the close."],
        [100, 103, 98, 102, "Buyers return in this toy scenario, not necessarily next time."],
        [102, 103, 97, 99, "A wider range shows uncertainty, not a reliable signal."],
        [99, 101, 96, 100, "The close edges up while the low reaches lower."],
        [100, 104, 99, 103, "A fictional product update lifts sentiment temporarily."],
        [103, 105, 101, 102, "Some of that move fades; headlines can cut both ways."],
        [102, 104, 98, 101, "The round ends near its start. Short snapshots can mislead."]
      ]
    },
    swing: {
      name: "Northstar Orchard (fictional)",
      caption: "A made-up sequence with changing momentum; past candles do not predict the next one.",
      candles: [
        [80, 83, 78, 82, "The fictional series starts with a small rise."],
        [82, 86, 81, 85, "A second higher close can invite pattern-seeking."],
        [85, 88, 83, 84, "The next close falls; patterns are not guarantees."],
        [84, 85, 79, 80, "A sharper pullback tests confidence in the earlier move."],
        [80, 84, 78, 83, "A rebound appears, but does not erase the risk."],
        [83, 87, 81, 86, "A fictional harvest report improves sentiment."],
        [86, 88, 82, 83, "The rise reverses; news and price can move unpredictably."],
        [83, 84, 77, 79, "A broad decline shows how quickly a story can change."],
        [79, 82, 76, 81, "The close recovers some ground, with a lower intraperiod low."],
        [81, 86, 80, 85, "Optimism returns in the fictional market."],
        [85, 87, 81, 82, "That optimism fades in the next interval."],
        [82, 84, 78, 80, "The round ends below its opening price."]
      ]
    },
    active: {
      name: "Copper Kite Works (fictional)",
      caption: "A deliberately noisy sequence to explore how fast changes can feel—not a real-time feed.",
      candles: [
        [120, 128, 116, 126, "A large opening range immediately adds uncertainty."],
        [126, 130, 113, 117, "The close reverses sharply from the high."],
        [117, 125, 111, 123, "A quick rebound can make the sequence hard to interpret."],
        [123, 124, 108, 111, "A sudden drop erases the previous candle's gain."],
        [111, 122, 109, 120, "A fast recovery appears; volatility cuts both ways."],
        [120, 131, 117, 127, "A fictional rumor lifts the price, but rumors may be wrong."],
        [127, 129, 110, 113, "The move reverses as uncertainty increases."],
        [113, 119, 105, 108, "A wide down candle illustrates how losses can compound."],
        [108, 121, 106, 118, "A sharp bounce does not make the path predictable."],
        [118, 124, 112, 115, "The price falls back within the same noisy sequence."],
        [115, 126, 113, 123, "A final rally cannot remove earlier downside risk."],
        [123, 125, 107, 110, "The round closes lower; active decisions would not ensure a better result."]
      ]
    }
  };
  const productScenarios = {
    margin: {
      title: "Margin Trading",
      description: "Borrowing to increase exposure can magnify losses. A lender may also require extra funds or close a position when collateral falls.",
      html: "<strong>Fictional example:</strong> $1,000 of your own money supports $5,000 of exposure. A 5% adverse move equals a $250 loss—25% of your starting funds—before interest, fees, or liquidation effects. A larger move could use up the remaining funds."
    },
    futures: {
      title: "Futures",
      description: "A futures contract creates obligations tied to a future date. Leverage, daily settlement, expiry, and margin requirements can make losses grow quickly.",
      html: "<strong>Fictional example:</strong> $1,000 of margin supports $10,000 of exposure. A 5% adverse move represents a $500 loss, or half of the example margin, before fees or any further price movement. Losses can exceed the initial margin."
    },
    options: {
      title: "Options",
      description: "Options have expiry dates and depend on factors such as the underlying price, time, and volatility. Their value can fall even when the underlying price moves in an expected direction.",
      html: "<strong>Simplified buyer example:</strong> a fictional option premium costs $200. If it expires worthless, the entire $200 premium is lost. This omits pricing, fees, and many contract details; option sellers can face substantially different and potentially much larger risks."
    },
    cfds: {
      title: "CFDs",
      description: "Contracts for difference are complex leveraged products. Financing charges, spreads, counterparty terms, and rapid price changes can add risk.",
      html: "<strong>Fictional example:</strong> $1,000 supports $10,000 of exposure. A 5% adverse move is a $500 loss—half the starting funds—before financing, spreads, or other charges. A further adverse move could exceed the initial amount."
    },
    leveraged: {
      title: "Leveraged Products",
      description: "A product that targets a multiple of daily returns may not deliver that multiple over longer periods. Compounding and volatility can create unexpected outcomes.",
      html: "<strong>Fictional one-day example:</strong> a 3× daily exposure facing a 5% adverse move would have an approximate 15% loss for that day, before fees and tracking differences. Across multiple days, results can diverge from three times the overall move."
    }
  };
  const currency = new Intl.NumberFormat(undefined, { style: "currency", currency: "USD", maximumFractionDigits: 2 });
  const state = {
    path: "",
    revealed: 0,
    cash: 1000,
    units: 0,
    basis: 0,
    realized: 0,
    decisions: 0,
    achievements: new Set(),
    exploredProducts: new Set()
  };
  const chartSection = document.querySelector("[data-game-section]");
  const riskSection = document.querySelector("#risk-lab");
  const gameButtons = [...document.querySelectorAll("[data-decision]")];
  const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
  const award = (key) => state.achievements.add(key);
  const renderAchievements = () => {
    document.querySelectorAll("[data-achievement]").forEach((badge) => {
      const unlocked = state.achievements.has(badge.dataset.achievement);
      badge.classList.toggle("unlocked", unlocked);
      badge.querySelector("strong").textContent = unlocked ? "Unlocked" : "Locked";
    });
  };
  const renderScore = () => {
    const price = state.revealed ? chartSets[state.path].candles[state.revealed - 1][3] : 0;
    const unrealized = state.units ? (price - state.basis) * state.units : 0;
    const pnl = state.realized + unrealized;
    document.querySelector("[data-cash]").textContent = currency.format(state.cash);
    document.querySelector("[data-units]").textContent = String(state.units);
    document.querySelector("[data-pnl]").textContent = state.decisions ? currency.format(pnl) : "—";
    document.querySelector("[data-pnl]").classList.toggle("is-negative", pnl < 0);
    document.querySelector("[data-pnl]").classList.toggle("is-positive", pnl > 0);
    document.querySelector("[data-decisions]").textContent = String(state.decisions);
  };
  const renderChart = () => {
    const svg = document.querySelector("[data-kline-chart]");
    const title = document.querySelector("[data-chart-name]");
    const caption = document.querySelector("[data-chart-caption]");
    const latest = document.querySelector("[data-current-price]");
    const count = document.querySelector("[data-candle-count]");
    if (!state.path) {
      svg.replaceChildren();
      svg.setAttribute("aria-label", "Fictional candlestick chart will appear after you choose a path");
      title.textContent = "Choose a path to reveal a chart";
      caption.textContent = "Select a learning path above to begin. No real market data is displayed.";
      latest.textContent = "—";
      count.textContent = "0 candles revealed";
      gameButtons.forEach((button) => { button.disabled = true; });
      renderScore();
      return;
    }
    const set = chartSets[state.path];
    const visible = set.candles.slice(0, state.revealed);
    const lows = visible.map((candle) => candle[2]);
    const highs = visible.map((candle) => candle[1]);
    const min = Math.min(...lows) - 2;
    const max = Math.max(...highs) + 2;
    const y = (price) => 265 - ((price - min) / (max - min || 1)) * 220;
    const step = 620 / Math.max(visible.length, 1);
    const marks = [0, 1, 2, 3, 4].map((line) => {
      const price = min + ((max - min) * line) / 4;
      const lineY = y(price);
      return `<line x1="54" y1="${lineY}" x2="690" y2="${lineY}" class="chart-gridline"/><text x="8" y="${lineY + 4}" class="chart-axis-label">${price.toFixed(0)}</text>`;
    }).join("");
    const bars = visible.map((candle, index) => {
      const [open, high, low, close] = candle;
      const x = 70 + index * step + step / 2;
      const top = Math.min(y(open), y(close));
      const height = Math.max(3, Math.abs(y(open) - y(close)));
      const cls = close >= open ? "candle-rise" : "candle-fall";
      return `<g class="${cls}"><line x1="${x}" y1="${y(high)}" x2="${x}" y2="${y(low)}" class="candle-wick"/><rect x="${x - Math.min(16, step * .28)}" y="${top}" width="${Math.min(32, step * .56)}" height="${height}" rx="2" class="candle-body"><title>Fictional candle ${index + 1}: open ${open}, high ${high}, low ${low}, close ${close}</title></rect><text x="${x}" y="286" text-anchor="middle" class="chart-axis-label">${index + 1}</text></g>`;
    }).join("");
    svg.innerHTML = `${marks}${bars}`;
    svg.setAttribute("aria-label", `${set.name} fictional candlestick chart. ${visible.length} of ${set.candles.length} candles revealed. Latest close ${visible[visible.length - 1][3]}.`);
    title.textContent = set.name;
    caption.textContent = set.caption;
    latest.textContent = currency.format(visible[visible.length - 1][3]);
    count.textContent = `${visible.length} of ${set.candles.length} fictional candles revealed`;
    const finished = state.revealed >= set.candles.length;
    gameButtons.forEach((button) => { button.disabled = finished; });
    document.querySelector("[data-game-feedback]").textContent = finished
      ? "Round complete. Review the chart as a whole: it still cannot tell you what happens in a real market."
      : `Candle ${visible.length} of ${set.candles.length}. Choose an action or observe the fictional chart.`;
    renderScore();
  };
  const choosePath = (path) => {
    state.path = path;
    award("explorer");
    document.querySelectorAll("[data-path]").forEach((button) => {
      const selected = button.dataset.path === path;
      button.setAttribute("aria-pressed", String(selected));
      button.classList.toggle("selected", selected);
    });
    const isRiskPath = path === "risk";
    chartSection.hidden = isRiskPath;
    riskSection.classList.toggle("risk-focus", isRiskPath);
    document.querySelector("[data-path-status]").textContent = isRiskPath
      ? "Risk Laboratory selected. Review product risks below; no chart trade is required."
      : `${document.querySelector(`[data-path="${path}"] strong`).textContent} selected. The chart is fictional; choose a learning action, not a real-world strategy.`;
    renderAchievements();
    if (!isRiskPath) {
      state.revealed = 5;
      state.cash = 1000;
      state.units = 0;
      state.basis = 0;
      state.realized = 0;
      state.decisions = 0;
      document.querySelector("[data-decision-explanation]").hidden = true;
      renderChart();
      chartSection.scrollIntoView({ behavior: "smooth", block: "start" });
    } else {
      riskSection.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };
  const explainDecision = (action, priorPrice, nextPrice, eventText, tradeText) => {
    const change = nextPrice - priorPrice;
    const changeText = change > 0 ? `rose by ${currency.format(change)}` : change < 0 ? `fell by ${currency.format(Math.abs(change))}` : "did not change";
    const reasoning = {
      buy: "Possible reasoning: someone might be testing how a new position responds, while accepting that the price could move either way.",
      sell: "Possible reasoning: someone might be reducing exposure or recording a result. Selling does not guarantee a better outcome.",
      hold: "Possible reasoning: observing can avoid an immediate change, but a held position can still gain or lose value."
    }[action];
    const risk = action === "buy"
      ? "Risk to notice: the next move can be down, and a purchase can lose value."
      : action === "sell"
        ? "Risk to notice: selling can lock in a loss or miss a later move; the sequence gives no certainty."
        : "Risk to notice: inaction does not remove risk from any existing position.";
    const box = document.querySelector("[data-decision-explanation]");
    box.innerHTML = `<strong>What happened?</strong><p>The next fictional close ${changeText}. ${escapeHtml(eventText)} ${escapeHtml(tradeText)}</p><strong>One possible way to think about it</strong><p>${reasoning}</p><strong>Risk reminder</strong><p>${risk} No single action is always correct.</p>`;
    box.hidden = false;
  };
  const makeDecision = (action) => {
    if (!state.path || state.path === "risk") return;
    const set = chartSets[state.path];
    const currentPrice = set.candles[state.revealed - 1][3];
    const previousCash = state.cash;
    let tradeText = "No practice unit changed hands.";
    if (action === "buy") {
      if (state.cash >= currentPrice) {
        state.basis = ((state.basis * state.units) + currentPrice) / (state.units + 1);
        state.units += 1;
        state.cash -= currentPrice;
        tradeText = `One fictional practice unit was added at ${currency.format(currentPrice)}.`;
        award("trade");
      } else {
        tradeText = "There were not enough fictional practice credits for a unit, so no practice trade occurred.";
      }
    } else if (action === "sell") {
      if (state.units > 0) {
        state.realized += currentPrice - state.basis;
        state.units -= 1;
        state.cash += currentPrice;
        tradeText = `One fictional practice unit was sold at ${currency.format(currentPrice)}.`;
        award("trade");
        if (state.realized > 0) award("profit");
      } else {
        tradeText = "There was no practice unit to sell, so no trade occurred. This is a reminder that selling requires something to sell in this exercise.";
      }
    } else {
      tradeText = `Practice credits were unchanged at ${currency.format(previousCash)}.`;
    }
    state.decisions += 1;
    if (state.decisions >= 3) award("student");
    if (state.revealed < set.candles.length) {
      const next = set.candles[state.revealed];
      state.revealed += 1;
      explainDecision(action, currentPrice, next[3], next[4], tradeText);
    } else {
      document.querySelector("[data-decision-explanation]").innerHTML = `<strong>Round reflection</strong><p>${escapeHtml(tradeText)} The final candle is already visible. Consider how the full sequence differed from any early impression.</p><strong>Risk reminder</strong><p>Completing a pattern in a toy chart does not make future moves predictable.</p>`;
      document.querySelector("[data-decision-explanation]").hidden = false;
    }
    if (state.revealed >= set.candles.length) award("survivor");
    renderAchievements();
    renderChart();
  };
  const selectProduct = (key) => {
    const product = productScenarios[key];
    if (!product) return;
    state.exploredProducts.add(key);
    if (state.exploredProducts.size === Object.keys(productScenarios).length) award("risk");
    document.querySelectorAll("[data-product]").forEach((button) => {
      const selected = button.dataset.product === key;
      button.setAttribute("aria-pressed", String(selected));
      button.classList.toggle("selected", selected);
    });
    document.querySelector("[data-risk-scenario-title]").textContent = product.title;
    document.querySelector("[data-risk-description]").textContent = product.description;
    const example = document.querySelector("[data-risk-example]");
    example.innerHTML = product.html;
    example.hidden = false;
    renderAchievements();
  };

  arena.querySelectorAll("[data-path]").forEach((button) => {
    button.addEventListener("click", () => choosePath(button.dataset.path));
  });
  gameButtons.forEach((button) => button.addEventListener("click", () => makeDecision(button.dataset.decision)));
  document.querySelectorAll("[data-product]").forEach((button) => {
    button.addEventListener("click", () => selectProduct(button.dataset.product));
  });
  document.querySelector("[data-reset-game]").addEventListener("click", () => {
    state.path = "";
    state.revealed = 0;
    state.cash = 1000;
    state.units = 0;
    state.basis = 0;
    state.realized = 0;
    state.decisions = 0;
    state.achievements.clear();
    state.exploredProducts.clear();
    document.querySelectorAll("[data-path]").forEach((button) => {
      button.setAttribute("aria-pressed", "false");
      button.classList.remove("selected");
    });
    document.querySelectorAll("[data-product]").forEach((button) => {
      button.setAttribute("aria-pressed", "false");
      button.classList.remove("selected");
    });
    chartSection.hidden = false;
    riskSection.classList.remove("risk-focus");
    document.querySelector("[data-decision-explanation]").hidden = true;
    document.querySelector("[data-risk-scenario-title]").textContent = "Choose a product to inspect a risk";
    document.querySelector("[data-risk-description]").textContent = "Each scenario uses invented numbers and deliberately focuses on a possible downside. Select any product to see its simplified example.";
    document.querySelector("[data-risk-example]").hidden = true;
    document.querySelector("[data-game-feedback]").textContent = "Your practice round will begin when you choose one of the first three paths.";
    document.querySelector("[data-path-status]").textContent = "Choose a path to begin. Your progress lasts only for this visit.";
    renderAchievements();
    renderChart();
  });
  renderAchievements();
  renderChart();
})();
