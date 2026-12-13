(() => {
  const root = document.documentElement;
  const themeToggle = document.querySelector("[data-theme-toggle]");
  let savedTheme = null;
  try {
    savedTheme = localStorage.getItem("berry-theme");
  } catch (error) {
    console.warn("The saved theme preference is unavailable in this browser.", error);
  }
  if (savedTheme) root.dataset.theme = savedTheme;
  if (themeToggle) {
    const label = () => {
      themeToggle.setAttribute("aria-label", root.dataset.theme === "dark" ? "Switch to light mode" : "Switch to dark mode");
      themeToggle.textContent = root.dataset.theme === "dark" ? "☀" : "☾";
    };
    label();
    themeToggle.addEventListener("click", () => {
      root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
      try {
        localStorage.setItem("berry-theme", root.dataset.theme);
      } catch (error) {
        console.warn("The theme preference could not be saved in this browser.", error);
      }
      label();
    });
  }
  const menuToggle = document.querySelector("[data-menu-toggle]");
  const nav = document.querySelector("[data-nav-links]");
  if (menuToggle && nav) menuToggle.addEventListener("click", () => {
    const open = nav.classList.toggle("open");
    menuToggle.setAttribute("aria-expanded", String(open));
  });

  const search = document.querySelector("[data-tool-search]");
  if (search) {
    const cards = [...document.querySelectorAll("[data-tool-card]")];
    const empty = document.querySelector("[data-empty-state]");
    search.addEventListener("input", () => {
      const query = search.value.trim().toLowerCase();
      let visible = 0;
      cards.forEach((card) => { const match = card.textContent.toLowerCase().includes(query); card.hidden = !match; if (match) visible++; });
      if (empty) empty.style.display = visible ? "none" : "block";
    });
    const initialQuery = new URLSearchParams(location.search).get("q");
    if (initialQuery) {
      search.value = initialQuery;
      search.dispatchEvent(new Event("input", { bubbles: true }));
    }
  }

  const form = document.querySelector("[data-calculator]");
  if (form) {
    const error = document.querySelector("[data-error]");
    const output = document.querySelector("[data-result]");
    const currencySelect = form.querySelector('[name="currency"]');
    let resultSummary = "";
    const number = (name) => {
      const value = form.elements[name]?.value?.trim();
      return value ? Number(value) : NaN;
    };
    const money = (value) => new Intl.NumberFormat(undefined, { style:"currency", currency:currencySelect?.value || "USD", maximumFractionDigits:2 }).format(value);
    const setError = (message) => { if (error) error.textContent = message; };
    const valid = (checks) => checks.every(([name,label,min,max]) => {
      const value = number(name);
      if (!Number.isFinite(value) || value < min || value > max) {
        setError(`${label} must be between ${min.toLocaleString()} and ${max.toLocaleString()}.`);
        form.elements[name]?.focus();
        return false;
      }
      return true;
    });
    const setResult = (headline, stats, note) => {
      output.querySelector("[data-result-amount]").textContent = headline;
      output.querySelector("[data-result-stats]").innerHTML = stats.map(([label,value]) => `<div class="result-stat"><span>${label}</span><strong>${value}</strong></div>`).join("");
      output.querySelector("[data-result-note]").textContent = note;
      resultSummary = `${document.title.split("|")[0].trim()}\n${headline}\n${stats.map(([label,value]) => `${label}: ${value}`).join("\n")}\n${note}`;
    };
    const calculate = () => {
      setError("");
      const type = form.dataset.calculator;
      const payPeriod = document.querySelector('[name="pay-period"]');
      if (type === "compound") {
        if (!valid([["principal","Starting amount",0,1e12],["rate","Annual interest rate",0,100],["years","Investment period",.1,100],["monthly","Monthly contribution",0,1e9]])) return;
        const p=number("principal"),r=number("rate")/1200,n=Math.round(number("years")*12),m=number("monthly"),growth=Math.pow(1+r,n);
        const balance=p*growth+(r?m*((growth-1)/r):m*n), deposits=p+m*n;
        setResult(money(balance),[["Total contributions",money(deposits)],["Interest earned",money(balance-deposits)],["Time invested",`${n} months`]],"Estimate assumes monthly compounding and contributions at the end of each month. Actual returns vary.");
      } else if (type === "emergency") {
        if (!valid([["expenses","Monthly essential expenses",1,1e9],["months","Target months of expenses",1,24],["current","Current emergency savings",0,1e12],["monthly","Monthly contribution",0,1e9]])) return;
        const target=number("expenses")*number("months"),current=number("current"),monthly=number("monthly"),shortfall=Math.max(0,target-current);
        if (!shortfall) {
          setResult(money(target),[["Savings target",money(target)],["Current savings",money(current)],["Amount above target",money(current-target)]],"Your current savings meet or exceed this expense-based target.");
          return;
        }
        if (!monthly) { setError("Enter a monthly contribution to estimate how long it may take to reach your target."); return; }
        setResult(money(target),[["Savings target",money(target)],["Amount still needed",money(shortfall)],["Estimated timeline",`${Math.ceil(shortfall/monthly)} months`]],"This estimate uses your essential expenses and assumes steady monthly contributions without interest.");
      } else if (type === "savings") {
        if (!valid([["goal","Savings goal",1,1e12],["current","Current savings",0,1e12],["rate","Annual interest rate",0,100],["monthly","Monthly contribution",0,1e9]])) return;
        const goal=number("goal"),current=number("current"),monthly=number("monthly"),r=number("rate")/1200;
        if (current>=goal) { setResult(money(current),[["Goal",money(goal)],["Amount above goal",money(current-goal)],["Time needed","Already reached"]],"Your current savings meet or exceed your target."); return; }
        if (!monthly && !r) { setError("Enter a monthly contribution or a positive interest rate to estimate a timeline."); return; }
        let months=0,balance=current;
        while(balance<goal&&months<1200){balance=balance*(1+r)+monthly;months++;}
        if(balance<goal){setError("This goal is not reachable with these inputs within 100 years. Increase your contribution or adjust your goal.");return;}
        setResult(`${months} months`,[["Estimated finish",new Date(new Date().getFullYear(),new Date().getMonth()+months,1).toLocaleDateString(undefined,{month:"long",year:"numeric"})],["Balance at goal",money(balance)],["Contributions added",money(monthly*months)]],"Assumes consistent end-of-month deposits and a steady annual rate; actual returns can differ.");
      } else if (type === "loan") {
        if (!valid([["amount","Loan amount",1,1e12],["rate","Annual interest rate",0,100],["years","Loan term",.1,100]])) return;
        const p=number("amount"),r=number("rate")/1200,n=Math.round(number("years")*12),payment=r?p*r/(1-Math.pow(1+r,-n)):p/n,total=payment*n;
        setResult(money(payment),[["Total of payments",money(total)],["Total interest",money(total-p)],["Number of payments",String(n)]],"Estimate excludes fees, taxes, insurance, and changes to rates. Your lender's schedule may differ.");
      } else if (type === "salary") {
        if (!valid([["salary","Gross annual salary",0,1e12],["tax","Estimated tax rate",0,100]])) return;
        const gross=number("salary"),tax=number("tax")/100,net=gross*(1-tax),divisor=payPeriod?Number(payPeriod.value):12;
        const labels={52:"Weekly take-home",26:"Biweekly take-home",24:"Semi-monthly take-home",12:"Monthly take-home"};
        setResult(money(net),[["Gross per year",money(gross)],["Estimated tax per year",money(gross*tax)],[labels[divisor]||"Per-pay-period take-home",money(net/divisor)]],"This simplified estimate applies one flat tax rate and does not include deductions, credits, or local rules.");
      } else if (type === "retirement") {
        if (!valid([["current","Current retirement savings",0,1e12],["rate","Assumed annual return",0,100],["years","Years until retirement",.1,100],["monthly","Monthly contribution",0,1e9]])) return;
        const current=number("current"),r=number("rate")/1200,n=Math.round(number("years")*12),monthly=number("monthly"),growth=Math.pow(1+r,n);
        const balance=current*growth+(r?monthly*((growth-1)/r):monthly*n),contributions=current+monthly*n;
        setResult(money(balance),[["Total contributions",money(contributions)],["Estimated growth",money(balance-contributions)],["Contribution period",`${n} months`]],"Projection assumes a steady return, monthly compounding, and end-of-month contributions. Actual investment returns vary.");
      } else if (type === "inflation") {
        if (!valid([["amount","Current amount",0,1e12],["rate","Annual inflation rate",0,100],["years","Years into the future",0,100]])) return;
        const amount=number("amount"),factor=Math.pow(1+number("rate")/100,number("years")),futureCost=amount*factor;
        setResult(money(futureCost),[["Current amount",money(amount)],["Estimated future cost",money(futureCost)],["Increase in estimated cost",money(futureCost-amount)]],"Illustration assumes a constant annual inflation rate. Actual price changes vary over time.");
      } else if (type === "budget") {
        if (!valid([["income","Monthly take-home income",0,1e12],["housing","Housing",0,1e12],["utilities","Utilities",0,1e12],["food","Food",0,1e12],["transport","Transportation",0,1e12],["debt","Debt payments",0,1e12],["other","Other spending",0,1e12]])) return;
        const income=number("income"),expenses=["housing","utilities","food","transport","debt","other"].reduce((sum,name)=>sum+number(name),0),remaining=income-expenses;
        setResult(money(remaining),[["Monthly income",money(income)],["Total expenses",money(expenses)],["Income remaining",`${income?(remaining/income*100).toFixed(1):"0.0"}%`]],remaining<0?"Your planned expenses exceed income. Review flexible categories and consider adjusting your plan.":"This is a simple monthly snapshot. Remember to include irregular expenses and savings goals.");
      }
    };
    form.addEventListener("input",calculate); form.addEventListener("change",calculate);
    form.addEventListener("submit",(event)=>{event.preventDefault();calculate();}); calculate();
    const copy=document.querySelector("[data-copy-results]");
    if(copy) copy.addEventListener("click",async()=>{
      if(!resultSummary)return;
      try{await navigator.clipboard.writeText(resultSummary);copy.textContent="Copied!";}
      catch{setError("Copy is unavailable in this browser. You can select and copy the results manually.");}
      window.setTimeout(()=>{copy.textContent="Copy results";},1800);
    });
    const share=document.querySelector("[data-share-results]");
    if(share) share.addEventListener("click",async()=>{
      try{
        if(navigator.share) await navigator.share({title:document.title,text:resultSummary,url:location.href});
        else{await navigator.clipboard.writeText(location.href);share.textContent="Link copied!";window.setTimeout(()=>{share.textContent="Share";},1800);}
      }catch(reason){if(reason?.name!=="AbortError")setError("Sharing is unavailable. Try copying the page URL instead.");}
    });
  }
  const contact=document.querySelector("[data-contact-form]");
  if(contact) contact.addEventListener("submit",(event)=>{
    event.preventDefault();
    const values=new FormData(contact);
    const subject=encodeURIComponent(`Berry Finance Tools: ${values.get("subject")}`);
    const body=encodeURIComponent(`Name: ${values.get("name")}\nEmail: ${values.get("email")}\n\n${values.get("message")}`);
    document.querySelector("[data-contact-status]").textContent="Your email app should open with your message. If it does not, contact hello@berryfinancetools.com.";
    location.href=`mailto:hello@berryfinancetools.com?subject=${subject}&body=${body}`;
  });

  const simulator = document.querySelector("[data-simulator]");
  if (simulator) {
    const stocks = {
      AAPL: { name: "Apple", price: 192.53 },
      MSFT: { name: "Microsoft", price: 417.88 },
      NVDA: { name: "Nvidia", price: 118.42 },
      TSLA: { name: "Tesla", price: 248.50 },
      AMZN: { name: "Amazon", price: 186.21 },
      GOOGL: { name: "Google", price: 174.35 }
    };
    const storageKey = "finance-tools-investment-simulator";
    const initialPrices = Object.fromEntries(Object.entries(stocks).map(([ticker, stock]) => [ticker, stock.price]));
    const freshState = () => ({
      cash: 100000,
      holdings: {},
      prices: { ...initialPrices },
      previousPrices: { ...initialPrices },
      marketDay: 1,
      transactions: []
    });
    const storageStatus = simulator.querySelector("[data-storage-status]");
    const tradeForm = simulator.querySelector("[data-trade-form]");
    const stockSelect = simulator.querySelector("[data-stock-select]");
    const quantityInput = tradeForm.elements.quantity;
    const tradeError = simulator.querySelector("[data-trade-error]");
    const tradeStatus = simulator.querySelector("[data-trade-status]");
    let storageAvailable = true;
    let state = freshState();
    const validAmount = (value) => Number.isFinite(value) && value >= 0;
    const readState = () => {
      let saved;
      try {
        saved = localStorage.getItem(storageKey);
      } catch (error) {
        storageAvailable = false;
        storageStatus.textContent = "Browser storage is unavailable. Your changes remain only until you leave or refresh this page.";
        console.warn("The saved simulator portfolio could not be read in this browser.", error);
        return;
      }
      if (!saved) return;
      try {
        const parsed = JSON.parse(saved);
        if (!parsed || !validAmount(parsed.cash) || !parsed.holdings || !parsed.prices || !parsed.previousPrices || !Number.isInteger(parsed.marketDay) || parsed.marketDay < 1 || !Array.isArray(parsed.transactions)) {
          throw new Error("Saved simulator data has an invalid format.");
        }
        state.cash = parsed.cash;
        state.marketDay = parsed.marketDay;
        for (const ticker of Object.keys(stocks)) {
          const price = parsed.prices[ticker];
          const previousPrice = parsed.previousPrices[ticker];
          const holding = parsed.holdings[ticker] || {};
          if (!Number.isFinite(price) || price <= 0 || !Number.isFinite(previousPrice) || previousPrice <= 0 || !validAmount(holding.shares || 0) || !validAmount(holding.costBasis || 0)) {
            throw new Error(`Saved simulator data for ${ticker} has an invalid value.`);
          }
          state.prices[ticker] = price;
          state.previousPrices[ticker] = previousPrice;
          if (holding.shares > 0) state.holdings[ticker] = { shares: holding.shares, costBasis: holding.costBasis };
        }
        state.transactions = parsed.transactions.filter((transaction) =>
          transaction && ["buy", "sell"].includes(transaction.side) &&
          Object.hasOwn(stocks, transaction.ticker) &&
          Number.isInteger(transaction.shares) && transaction.shares > 0 &&
          Number.isFinite(transaction.price) && transaction.price > 0 &&
          Number.isFinite(transaction.total) && transaction.total > 0 &&
          typeof transaction.time === "string"
        ).slice(0, 100);
      } catch (error) {
        storageStatus.textContent = "Saved portfolio data could not be loaded. A fresh practice portfolio is ready; try resetting browser storage if this continues.";
        console.warn("The saved simulator portfolio could not be loaded.", error);
        state = freshState();
      }
    };
    const saveState = () => {
      if (!storageAvailable) return false;
      try {
        localStorage.setItem(storageKey, JSON.stringify(state));
        storageStatus.textContent = "Your portfolio is saved in this browser only. Prices are illustrative—not live quotes.";
        return true;
      } catch (error) {
        storageAvailable = false;
        storageStatus.textContent = "Browser storage is unavailable. Your changes remain only until you leave or refresh this page.";
        console.warn("The simulator portfolio could not be saved in this browser.", error);
        return false;
      }
    };
    const money = (amount) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(amount);
    const signedMoney = (amount) => `${amount > 0 ? "+" : amount < 0 ? "−" : ""}${money(Math.abs(amount))}`;
    const movementPercent = (ticker) => ((state.prices[ticker] / state.previousPrices[ticker]) - 1) * 100;
    const movementClass = (value) => value > 0 ? "is-positive" : value < 0 ? "is-negative" : "is-neutral";
    const stockName = (ticker) => `${stocks[ticker].name} (${ticker})`;
    const addCell = (row, value, className = "") => {
      const cell = document.createElement("td");
      cell.textContent = value;
      if (className) cell.className = className;
      row.append(cell);
      return cell;
    };
    const render = () => {
      const invested = Object.entries(state.holdings).reduce((sum, [ticker, holding]) => sum + holding.shares * state.prices[ticker], 0);
      const portfolioValue = state.cash + invested;
      const profitLoss = portfolioValue - 100000;
      const performance = (profitLoss / 100000) * 100;
      simulator.querySelector("[data-total-value]").textContent = money(portfolioValue);
      simulator.querySelector("[data-cash-balance]").textContent = money(state.cash);
      simulator.querySelector("[data-invested-value]").textContent = money(invested);
      const pnl = simulator.querySelector("[data-total-pnl]");
      pnl.textContent = signedMoney(profitLoss);
      pnl.className = movementClass(profitLoss);
      const performanceOutput = simulator.querySelector("[data-performance]");
      performanceOutput.textContent = `${performance > 0 ? "+" : ""}${performance.toFixed(2)}% since starting`;
      performanceOutput.className = movementClass(performance);
      simulator.querySelector("[data-market-day]").textContent = String(state.marketDay);

      const marketRows = simulator.querySelector("[data-market-rows]");
      marketRows.replaceChildren();
      const dailyMovements = Object.keys(stocks).map((ticker) => ({ ticker, change: movementPercent(ticker) }));
      dailyMovements.forEach(({ ticker, change }) => {
        const row = document.createElement("tr");
        addCell(row, stockName(ticker), "company-cell");
        addCell(row, money(state.prices[ticker]));
        addCell(row, `${change > 0 ? "+" : ""}${change.toFixed(2)}%`, movementClass(change));
        addCell(row, String(state.holdings[ticker]?.shares || 0));
        marketRows.append(row);
      });

      const averageChange = dailyMovements.reduce((sum, item) => sum + item.change, 0) / dailyMovements.length;
      const best = dailyMovements.reduce((current, item) => item.change > current.change ? item : current);
      const worst = dailyMovements.reduce((current, item) => item.change < current.change ? item : current);
      simulator.querySelector("[data-market-summary]").textContent = state.marketDay === 1
        ? "Starting prices are illustrative. Refresh to generate a new, simulated trading session."
        : `The six-stock watchlist moved an average of ${averageChange > 0 ? "+" : ""}${averageChange.toFixed(2)}% this session. Short-term changes can go either way.`;
      const bestOutput = simulator.querySelector("[data-best-performer]");
      bestOutput.textContent = `${best.ticker} ${best.change > 0 ? "+" : ""}${best.change.toFixed(2)}%`;
      bestOutput.className = movementClass(best.change);
      const worstOutput = simulator.querySelector("[data-worst-performer]");
      worstOutput.textContent = `${worst.ticker} ${worst.change > 0 ? "+" : ""}${worst.change.toFixed(2)}%`;
      worstOutput.className = movementClass(worst.change);

      const holdingsRows = simulator.querySelector("[data-holdings-rows]");
      holdingsRows.replaceChildren();
      const heldPositions = Object.entries(state.holdings).filter(([, holding]) => holding.shares > 0);
      simulator.querySelector("[data-holdings-empty]").hidden = heldPositions.length > 0;
      heldPositions.forEach(([ticker, holding]) => {
        const row = document.createElement("tr");
        const value = holding.shares * state.prices[ticker];
        const gainLoss = value - holding.costBasis;
        addCell(row, stockName(ticker), "company-cell");
        addCell(row, String(holding.shares));
        addCell(row, money(holding.costBasis / holding.shares));
        addCell(row, money(value));
        addCell(row, signedMoney(gainLoss), movementClass(gainLoss));
        holdingsRows.append(row);
      });

      const transactionRows = simulator.querySelector("[data-transaction-rows]");
      transactionRows.replaceChildren();
      simulator.querySelector("[data-history-empty]").hidden = state.transactions.length > 0;
      state.transactions.forEach((transaction) => {
        const row = document.createElement("tr");
        addCell(row, new Date(transaction.time).toLocaleString());
        addCell(row, transaction.side === "buy" ? "Buy" : "Sell", transaction.side === "buy" ? "trade-buy" : "trade-sell");
        addCell(row, stockName(transaction.ticker), "company-cell");
        addCell(row, String(transaction.shares));
        addCell(row, money(transaction.price));
        addCell(row, money(transaction.total));
        transactionRows.append(row);
      });
      updateOrderEstimate();
    };
    const updateOrderEstimate = () => {
      const ticker = stockSelect.value;
      const quantity = Number(quantityInput.value);
      simulator.querySelector("[data-order-value]").textContent = money((stocks[ticker] ? state.prices[ticker] : 0) * (Number.isFinite(quantity) && quantity > 0 ? quantity : 0));
    };
    Object.entries(stocks).forEach(([ticker, stock]) => {
      const option = document.createElement("option");
      option.value = ticker;
      option.textContent = `${stock.name} (${ticker})`;
      stockSelect.append(option);
    });
    readState();
    render();
    tradeForm.addEventListener("input", updateOrderEstimate);
    tradeForm.addEventListener("change", updateOrderEstimate);
    tradeForm.addEventListener("submit", (event) => {
      event.preventDefault();
      tradeError.textContent = "";
      tradeStatus.textContent = "";
      const ticker = stockSelect.value;
      const shares = Number(quantityInput.value);
      if (!Object.hasOwn(stocks, ticker) || !Number.isInteger(shares) || shares < 1 || shares > 1000000) {
        tradeError.textContent = "Enter a whole number of shares between 1 and 1,000,000.";
        quantityInput.focus();
        return;
      }
      const side = event.submitter?.value;
      const total = shares * state.prices[ticker];
      const holding = state.holdings[ticker] || { shares: 0, costBasis: 0 };
      if (side === "buy") {
        if (total > state.cash) {
          tradeError.textContent = "You do not have enough virtual cash for this order.";
          return;
        }
        state.cash = Math.max(0, state.cash - total);
        state.holdings[ticker] = { shares: holding.shares + shares, costBasis: holding.costBasis + total };
      } else if (side === "sell") {
        if (shares > holding.shares) {
          tradeError.textContent = `You only own ${holding.shares} ${ticker} share${holding.shares === 1 ? "" : "s"}.`;
          return;
        }
        state.cash += total;
        const remainingShares = holding.shares - shares;
        if (remainingShares) state.holdings[ticker] = { shares: remainingShares, costBasis: holding.costBasis * (remainingShares / holding.shares) };
        else delete state.holdings[ticker];
      } else {
        tradeError.textContent = "Choose whether to buy or sell shares.";
        return;
      }
      state.transactions.unshift({ side, ticker, shares, price: state.prices[ticker], total, time: new Date().toISOString() });
      state.transactions = state.transactions.slice(0, 100);
      tradeStatus.textContent = `${side === "buy" ? "Bought" : "Sold"} ${shares} ${ticker} share${shares === 1 ? "" : "s"} at ${money(state.prices[ticker])} per share.`;
      render();
      saveState();
    });
    simulator.querySelector("[data-refresh-market]").addEventListener("click", () => {
      state.previousPrices = { ...state.prices };
      Object.keys(stocks).forEach((ticker) => {
        const dailyMove = (Math.random() - 0.5) * 0.05;
        state.prices[ticker] = Math.max(1, Math.round(state.prices[ticker] * (1 + dailyMove) * 100) / 100);
      });
      state.marketDay++;
      tradeStatus.textContent = `Simulated market session ${state.marketDay} is ready. Prices are fictional and for practice only.`;
      render();
      saveState();
    });
    simulator.querySelector("[data-reset-portfolio]").addEventListener("click", () => {
      if (!window.confirm("Reset your virtual cash, holdings, simulated prices, and transaction history?")) return;
      state = freshState();
      tradeError.textContent = "";
      tradeStatus.textContent = "Portfolio reset. Your virtual starting cash is $100,000.";
      render();
      saveState();
    });
  }
})();
