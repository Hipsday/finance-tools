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
      NTS: {
        name: "NovaTech Systems",
        industry: "Technology",
        price: 142.35,
        description: "A fictional technology business building data-management tools and computing modules for growing organizations.",
        summary: "Earns revenue from software subscriptions and sales of specialized computing equipment.",
        risk: "High",
        growthPotential: "High"
      },
      GCE: {
        name: "GreenCore Energy",
        industry: "Renewable Energy",
        price: 84.72,
        description: "A fictional clean-energy developer focused on renewable power projects and grid-scale storage.",
        summary: "Builds and operates energy installations, with results shaped by project costs, financing, and changing power demand.",
        risk: "High",
        growthPotential: "High"
      },
      HRG: {
        name: "Horizon Retail Group",
        industry: "Consumer Retail",
        price: 63.18,
        description: "A fictional retailer serving households through neighborhood shops and an online storefront.",
        summary: "Sells everyday goods and apparel, with performance linked to customer spending, inventory, and operating costs.",
        risk: "Moderate",
        growthPotential: "Moderate"
      },
      SLG: {
        name: "SkyLink Logistics",
        industry: "Transportation",
        price: 97.40,
        description: "A fictional transportation company moving freight through regional delivery and warehousing networks.",
        summary: "Coordinates shipments and storage for business customers; fuel, labor, and shipment volumes affect margins.",
        risk: "Moderate",
        growthPotential: "Moderate"
      },
      TIW: {
        name: "Titan Industrial Works",
        industry: "Manufacturing",
        price: 121.65,
        description: "A fictional manufacturer of industrial motors, precision tools, and durable production equipment.",
        summary: "Sells equipment and replacement parts to factories, with demand influenced by investment and production cycles.",
        risk: "Moderate",
        growthPotential: "Moderate"
      },
      AHS: {
        name: "Apex Health Solutions",
        industry: "Healthcare",
        price: 76.28,
        description: "A fictional healthcare business developing diagnostic equipment and remote patient-monitoring services.",
        summary: "Combines device sales with recurring service contracts; product adoption, research costs, and approvals shape results.",
        risk: "High",
        growthPotential: "High"
      }
    };
    const emergencyFundTarget = 12000;
    const essentialMonthlyCost = 4000;
    const challengeCost = 2500;
    const journeyStages = [
      { id: "foundation", title: "Financial Foundation", description: "Build a 3-month emergency fund of $12,000.", complete: (m) => m.emergencyFund >= emergencyFundTarget, progress: (m) => m.emergencyFund / emergencyFundTarget },
      { id: "smart-investing", title: "Smart Investing", description: "Invest in at least $1,000 of fictional stocks.", complete: (m) => m.stockValue >= 1000, progress: (m) => m.stockValue / 1000 },
      { id: "asset-protection", title: "Asset Protection", description: "Hold $5,000 in bonds and keep modeled risk below 70.", complete: (m) => m.bondValue >= 5000 && m.riskScore < 70, progress: (m) => Math.min(m.bondValue / 5000 * 0.8, 0.8) + (m.riskScore < 70 ? 0.2 : 0) },
      { id: "real-assets", title: "Real Asset Ownership", description: "Buy a unit in the fictional property pool.", complete: (m) => m.propertyValue > 0, progress: (m) => m.propertyValue > 0 ? 1 : 0 },
      { id: "wealth-expansion", title: "Wealth Expansion", description: "Reach $120,000 in net worth.", complete: (m) => m.netWorth >= 120000, progress: (m) => m.netWorth / 120000 },
      { id: "economic-resilience", title: "Economic Resilience", description: "Fully cover at least one unexpected expense during an employment challenge.", complete: (m) => m.challengesSurvived > 0, progress: (m) => m.challengesSurvived > 0 ? 1 : 0 },
      { id: "passive-income", title: "Passive Income", description: "Build estimated monthly income of at least $500.", complete: (m) => m.monthlyPassiveIncome >= 500, progress: (m) => m.monthlyPassiveIncome / 500 },
      { id: "financial-freedom", title: "Financial Freedom", description: "Cover the modeled essential monthly costs with passive income.", complete: (m) => m.freedomProgress >= 100, progress: (m) => m.freedomProgress / 100 },
      { id: "legacy-builder", title: "Legacy Builder", description: "Reach $1,000,000 in simulated net worth.", complete: (m) => m.netWorth >= 1000000, progress: (m) => m.netWorth / 1000000 }
    ];
    const economicEvents = [
      { title: "The Mirrored Ledger", category: "Asset bubble", description: "Crowds chase a fashionable store of value because recent prices keep rising. Buyers borrow more and begin treating yesterday's gains as proof of tomorrow's.", stockShock: 5, cashShock: -1.2, housingShock: 2.5, livingCostShock: 1.2, stocks: "Optimism lifts broad share prices, but valuations grow more fragile.", cash: "Rising prices modestly erode what idle cash can buy.", realEstate: "Easy optimism spills into property demand.", livingCosts: "Popular goods and services become a little more expensive.", lesson: "A rising price is not the same as a rising underlying value. Notice leverage and concentration before a crowd gets carried away." },
      { title: "Borrowed Skyline", category: "Housing boom", description: "Lenders loosen terms while households compete for limited homes. Construction cannot keep pace, and buyers stretch their budgets to get in.", stockShock: 2, cashShock: -2, housingShock: 7, livingCostShock: 2.5, stocks: "Construction and consumer optimism lift the simulated market.", cash: "Higher housing and service costs reduce cash purchasing power.", realEstate: "Rapid demand pushes the housing index sharply higher.", livingCosts: "Rents, repairs, and local services rise with demand.", lesson: "A booming asset can make borrowing feel safe. Consider affordability if prices or income later move the other way." },
      { title: "The Empty Auction", category: "Market crash", description: "Investors reassess stretched prices at the same time. Buyers step aside, sellers rush for the exits, and quoted values fall before confidence returns.", stockShock: -11, cashShock: 0.4, housingShock: -3, livingCostShock: -0.5, stocks: "A sudden repricing sends simulated shares lower.", cash: "With some prices easing, cash purchasing power edges up.", realEstate: "Uncertainty cools property demand and valuations.", livingCosts: "Weaker demand slightly eases discretionary prices.", lesson: "Sharp declines are unsettling, but selling in a panic can turn a temporary paper loss into a permanent one. Revisit your time horizon and risk capacity." },
      { title: "The Grocery Cart Spiral", category: "Inflation shock", description: "A fictional run of production delays and higher transport costs pushes everyday essentials up faster than household budgets can adjust.", stockShock: -3, cashShock: -3.2, housingShock: 1, livingCostShock: 4.5, stocks: "Higher input costs squeeze profits across the simulated market.", cash: "Cash loses noticeable purchasing power as prices jump.", realEstate: "Some buyers look to property as a store of value.", livingCosts: "Food, transport, and household essentials rise quickly.", lesson: "Inflation affects real returns. Compare growth after costs, not just the number in an account." },
      { title: "Rooms Without Bidders", category: "Housing collapse", description: "After years of rapid building and easy borrowing, more homes come to market than buyers can afford. Sellers lower asking prices and projects stall.", stockShock: -5, cashShock: 0.8, housingShock: -9, livingCostShock: -1, stocks: "Builders and household-facing businesses weigh on shares.", cash: "Cooling prices make cash go a little further.", realEstate: "Unsold supply drives a steep decline in the housing index.", livingCosts: "Rents and home-related services soften modestly.", lesson: "Property prices can fall as well as rise. Leverage, liquidity, and the ability to hold through a downturn matter." },
      { title: "The Quiet Circuit", category: "Technology revolution", description: "A new generation of general-purpose tools helps small teams handle work that once took far longer. Adoption spreads unevenly as workers and businesses adapt.", stockShock: 7, cashShock: 1.1, housingShock: 1, livingCostShock: -1.5, stocks: "Expectations for future output lift the simulated share market.", cash: "Improved efficiency modestly strengthens purchasing power.", realEstate: "New work patterns shift demand without a sudden housing rush.", livingCosts: "Lower operating costs ease some service prices.", lesson: "Innovation can create long-run growth and short-run disruption at once. Future winners are difficult to identify in advance." },
      { title: "Locked Credit Doors", category: "Credit freeze", description: "Unclear loan losses make lenders cautious. Even viable households and workshops find it harder to borrow, delaying purchases and investment.", stockShock: -8, cashShock: 0.5, housingShock: -4, livingCostShock: 0.3, stocks: "Tighter financing and weaker demand pull shares down.", cash: "Slower spending helps preserve cash purchasing power.", realEstate: "Fewer approved buyers reduce home demand.", livingCosts: "Soft demand steadies everyday prices.", lesson: "Access to credit can disappear when uncertainty rises. Keep room in a plan for emergencies and avoid relying on constant refinancing." },
      { title: "More Made, Same Hours", category: "Productivity boom", description: "Better training and simpler processes let workshops produce more with the same time and materials. The gains spread gradually across the fictional economy.", stockShock: 4.5, cashShock: 1, housingShock: 1, livingCostShock: -1.8, stocks: "Higher output per worker supports business earnings.", cash: "Productivity gains nudge purchasing power higher.", realEstate: "Steadier incomes support gradual housing demand.", livingCosts: "More efficient production takes pressure off prices.", lesson: "Productivity can support sustainable growth, but gains may reach workers, customers, and investors at different speeds." },
      { title: "The Unfilled Shift", category: "Employment crisis", description: "Orders fade across several industries. Employers shorten shifts and pause hiring, leaving households less certain about their next paycheck.", stockShock: -6, cashShock: -0.8, housingShock: -2.5, livingCostShock: 0.5, stocks: "Weaker spending expectations lower simulated share prices.", cash: "Income uncertainty makes emergency cash more valuable, even as its buying power slips.", realEstate: "Fewer confident buyers cool housing demand.", livingCosts: "Essential bills stay sticky while income weakens.", lesson: "A portfolio is only one part of financial resilience. Emergency savings and a realistic time horizon help manage income shocks." },
      { title: "The Long Leverage", category: "Asset bubble", description: "A long stretch of gains encourages buyers to borrow against assets and chase more of the same. Few pause to ask what prices imply about future returns.", stockShock: 4, cashShock: -1.4, housingShock: 3, livingCostShock: 1.5, stocks: "Speculative demand drives shares higher for now.", cash: "Asset prices outpace idle cash and reduce its relative buying power.", realEstate: "Borrowed money adds fuel to property prices.", livingCosts: "Fees and high-demand services creep upward.", lesson: "Debt magnifies both gains and losses. Ask whether an investment still fits if prices stop rising." },
      { title: "The Sudden Checkout", category: "Market crash", description: "A wave of forced selling hits after investors discover they cannot all exit crowded positions at once. Buyers demand a larger cushion before returning.", stockShock: -9, cashShock: 1, housingShock: -5, livingCostShock: -1.5, stocks: "Fast selling causes a broad simulated drawdown.", cash: "Lower discretionary prices improve cash purchasing power.", realEstate: "Uncertainty and tighter budgets weigh on home values.", livingCosts: "Some non-essential costs fall as demand retreats.", lesson: "Liquidity can vanish just when it is needed most. Diversification and avoiding borrowed speculation can reduce fragility." },
      { title: "The Freight Knot", category: "Inflation shock", description: "A fictional bottleneck slows the movement of basic materials. Businesses pay more to deliver goods and pass some of the increase on to customers.", stockShock: -4.5, cashShock: -2.7, housingShock: 2.2, livingCostShock: 3.8, stocks: "Higher delivery bills squeeze margins across many businesses.", cash: "Faster price increases cut cash purchasing power.", realEstate: "Replacement costs lift some property valuations.", livingCosts: "Transport and household goods become more expensive.", lesson: "Supply disruptions can spread through prices. A diversified plan may be less exposed to any one cost shock." },
      { title: "The Rooftop Rush", category: "Housing boom", description: "New households form faster than builders can finish homes. Competition spreads from city apartments to smaller towns and pushes rents higher.", stockShock: 1.8, cashShock: -1.3, housingShock: 6.3, livingCostShock: 2.7, stocks: "Related businesses gain from the construction rush.", cash: "Housing costs take a larger share of what cash can buy.", realEstate: "Tight supply lifts the housing index.", livingCosts: "Rent and nearby services rise with demand.", lesson: "Housing is local and can be illiquid. Rising prices do not guarantee that any one buyer can comfortably afford a home." },
      { title: "The Stalled Workshop", category: "Employment crisis", description: "Orders fall and unfinished goods pile up. Smaller producers cut operating hours while workers delay major purchases and save what they can.", stockShock: -4.5, cashShock: -0.4, housingShock: -2.8, livingCostShock: 0.4, stocks: "Falling sales weaken the simulated market.", cash: "Cautious spending helps cash hold nearly steady purchasing power.", realEstate: "Uncertain jobs delay home moves and purchases.", livingCosts: "Most household bills change little in the near term.", lesson: "Economic stress can persist longer than expected. A financial plan should account for both market risk and employment risk." },
      { title: "The Paper Loan Season", category: "Credit freeze", description: "Lenders cannot agree on how to value complex promises, so they temporarily stop issuing many new loans while they review their books.", stockShock: -6.5, cashShock: 0.6, housingShock: -3.5, livingCostShock: 0.2, stocks: "Businesses dependent on borrowing lose market confidence.", cash: "Slower credit growth slightly supports cash purchasing power.", realEstate: "Fewer mortgages mean fewer completed home sales.", livingCosts: "Weaker demand limits price increases.", lesson: "Complex financial links can transmit stress quickly. Understand what an asset depends on, not only its recent return." },
      { title: "The Open Pattern", category: "Technology revolution", description: "Shared technical standards let new tools work together. Small firms can adopt useful systems without building every piece from scratch.", stockShock: 6.5, cashShock: 0.8, housingShock: 0.6, livingCostShock: -1.2, stocks: "The prospect of wider adoption lifts simulated shares.", cash: "Efficiency gains modestly improve cash purchasing power.", realEstate: "Flexible work shifts property demand gradually.", livingCosts: "Lower setup costs ease prices for some services.", lesson: "A useful technology can expand overall productivity, but its benefits may be uneven and take time to appear." },
      { title: "The Spare Hour Dividend", category: "Productivity boom", description: "Better scheduling and maintenance reduce wasted effort. More reliable output gives businesses room to meet demand without rapidly raising prices.", stockShock: 3.8, cashShock: 1.4, housingShock: 0.8, livingCostShock: -2.2, stocks: "Reliable production supports steady business expectations.", cash: "Stable prices improve the buying power of cash.", realEstate: "Gradual income growth supports measured demand.", livingCosts: "More output per hour eases everyday price pressure.", lesson: "Not all growth comes from speculation. Durable efficiency gains can support healthier long-term returns." },
      { title: "The Closing Bellows", category: "Housing collapse", description: "A wave of new homes arrives just as household formation slows. Sellers compete for fewer buyers, and unfinished developments are put on hold.", stockShock: -3.8, cashShock: 0.9, housingShock: -7.5, livingCostShock: -1.2, stocks: "Fewer home-related purchases weigh on share prices.", cash: "Cooling housing costs give cash a little more reach.", realEstate: "Excess listings pull down the housing index.", livingCosts: "Rents and home services ease slightly.", lesson: "Supply and demand can turn a local boom around. Avoid assuming that a recent trend will continue indefinitely." },
      { title: "The Price Tag Wave", category: "Inflation shock", description: "Several essential inputs become scarce at once. Businesses adjust prices quickly while household incomes take longer to catch up.", stockShock: -2.4, cashShock: -2.2, housingShock: 0.8, livingCostShock: 3.2, stocks: "Higher expenses challenge businesses that cannot adjust quickly.", cash: "A jump in essentials erodes cash purchasing power.", realEstate: "Replacement costs lend slight support to property prices.", livingCosts: "The cost of a typical household basket rises.", lesson: "Inflation can make a stable account balance buy less. Consider real purchasing power when comparing outcomes." },
      { title: "The Second-Hand Rally", category: "Asset bubble", description: "After a period of falling prices, buyers return quickly to assets that feel familiar. Excitement builds faster than evidence about future earnings.", stockShock: 5.5, cashShock: -0.7, housingShock: 2, livingCostShock: 0.9, stocks: "Renewed enthusiasm lifts simulated share prices.", cash: "Recovering asset prices slightly reduce cash's relative purchasing power.", realEstate: "Buyer interest lifts the housing index modestly.", livingCosts: "Demand adds mild pressure to popular services.", lesson: "A recovery can be real while some prices still run ahead of fundamentals. Compare expectations with evidence and your own risk tolerance." }
    ];
    const storageKey = "finance-tools-investment-simulator";
    const marketVersion = 2;
    const initialPrices = Object.fromEntries(Object.entries(stocks).map(([ticker, stock]) => [ticker, stock.price]));
    const freshState = () => ({
      marketVersion,
      cash: 100000,
      holdings: {},
      prices: { ...initialPrices },
      previousPrices: { ...initialPrices },
      marketDay: 1,
      eventIndex: -1,
      cashPowerIndex: 100,
      housingIndex: 100,
      livingCostIndex: 100,
      emergencyFund: 0,
      bonds: 0,
      propertyUnits: 0,
      propertyCostBasis: 0,
      passiveIncomeEarned: 0,
      challengesFaced: 0,
      challengesSurvived: 0,
      challengeStreak: 0,
      challengeDebt: 0,
      achievements: {},
      transactions: []
    });
    const storageStatus = simulator.querySelector("[data-storage-status]");
    const tradeForm = simulator.querySelector("[data-trade-form]");
    const stockSelect = simulator.querySelector("[data-stock-select]");
    const quantityInput = tradeForm.elements.quantity;
    const tradeError = simulator.querySelector("[data-trade-error]");
    const tradeStatus = simulator.querySelector("[data-trade-status]");
    let storageAvailable = true;
    let migrationRequired = false;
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
        if (parsed.marketVersion !== marketVersion) {
          state = freshState();
          migrationRequired = true;
          return;
        }
        const eventIndex = parsed.eventIndex ?? -1;
        const cashPowerIndex = parsed.cashPowerIndex ?? 100;
        const housingIndex = parsed.housingIndex ?? 100;
        const livingCostIndex = parsed.livingCostIndex ?? 100;
        const emergencyFund = parsed.emergencyFund ?? 0;
        const bonds = parsed.bonds ?? 0;
        const propertyUnits = parsed.propertyUnits ?? 0;
        const propertyCostBasis = parsed.propertyCostBasis ?? 0;
        const passiveIncomeEarned = parsed.passiveIncomeEarned ?? 0;
        const challengesFaced = parsed.challengesFaced ?? 0;
        const challengesSurvived = parsed.challengesSurvived ?? 0;
        const challengeStreak = parsed.challengeStreak ?? 0;
        const challengeDebt = parsed.challengeDebt ?? 0;
        if (!Number.isInteger(eventIndex) || eventIndex < -1 || eventIndex >= economicEvents.length ||
            ![cashPowerIndex, housingIndex, livingCostIndex].every((index) => Number.isFinite(index) && index > 0) ||
            ![emergencyFund, bonds, propertyUnits, propertyCostBasis, passiveIncomeEarned, challengeDebt].every(validAmount) ||
            ![challengesFaced, challengesSurvived, challengeStreak].every((count) => Number.isInteger(count) && count >= 0)) {
          throw new Error("Saved economic event data has an invalid value.");
        }
        state.cash = parsed.cash;
        state.marketDay = parsed.marketDay;
        state.eventIndex = eventIndex;
        state.cashPowerIndex = cashPowerIndex;
        state.housingIndex = housingIndex;
        state.livingCostIndex = livingCostIndex;
        state.emergencyFund = emergencyFund;
        state.bonds = bonds;
        state.propertyUnits = propertyUnits;
        state.propertyCostBasis = propertyCostBasis;
        state.passiveIncomeEarned = passiveIncomeEarned;
        state.challengesFaced = challengesFaced;
        state.challengesSurvived = challengesSurvived;
        state.challengeStreak = challengeStreak;
        state.challengeDebt = challengeDebt;
        const savedAchievements = parsed.achievements && typeof parsed.achievements === "object" && !Array.isArray(parsed.achievements) ? parsed.achievements : {};
        state.achievements = Object.fromEntries(Object.entries(savedAchievements).filter(([, earned]) => earned === true));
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
        storageStatus.textContent = "Your fictional portfolio is saved in this browser only. Prices are simulated.";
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
    const formatImpact = (value) => `${value > 0 ? "+" : ""}${value.toFixed(1)}%`;
    const stockName = (ticker) => `${stocks[ticker].name} (${ticker})`;
    const addCompanyCell = (row, ticker) => {
      const stock = stocks[ticker];
      const cell = document.createElement("td");
      cell.className = "company-profile-cell";
      const name = document.createElement("strong");
      name.className = "company-name";
      name.textContent = stock.name;
      const symbol = document.createElement("span");
      symbol.className = "company-meta";
      symbol.textContent = `${ticker} · Fictional share code`;
      const industry = document.createElement("span");
      industry.className = "company-industry";
      industry.textContent = stock.industry;
      const details = document.createElement("details");
      details.className = "company-profile-details";
      const summary = document.createElement("summary");
      summary.textContent = "Company profile";
      const description = document.createElement("p");
      description.textContent = stock.description;
      const business = document.createElement("p");
      business.textContent = `Business summary: ${stock.summary}`;
      const ratings = document.createElement("dl");
      ratings.className = "company-ratings";
      [["Risk level", stock.risk], ["Growth potential", stock.growthPotential]].forEach(([label, value]) => {
        const row = document.createElement("div");
        const term = document.createElement("dt");
        term.textContent = label;
        const description = document.createElement("dd");
        description.textContent = value;
        row.append(term, description);
        ratings.append(row);
      });
      details.append(summary, description, business, ratings);
      cell.append(name, symbol, industry, details);
      row.append(cell);
    };
    const updateEventDisplay = () => {
      simulator.querySelector("[data-cash-power-index]").textContent = state.cashPowerIndex.toFixed(2);
      simulator.querySelector("[data-housing-index]").textContent = state.housingIndex.toFixed(2);
      simulator.querySelector("[data-living-cost-index]").textContent = state.livingCostIndex.toFixed(2);
      const event = economicEvents[state.eventIndex];
      if (!event) {
        simulator.querySelector("[data-event-count]").textContent = "Ready for scenario 1 of 20";
        simulator.querySelector("[data-event-title]").textContent = "Advance the market to meet your first scenario";
        simulator.querySelector("[data-event-category]").textContent = "Fictional simulation";
        simulator.querySelector("[data-event-description]").textContent = "Each market refresh introduces a fictional economic pattern. See how it affects stocks, cash purchasing power, real estate, and everyday costs.";
        simulator.querySelector("[data-event-stocks]").textContent = "—";
        simulator.querySelector("[data-event-cash]").textContent = "—";
        simulator.querySelector("[data-event-housing]").textContent = "—";
        simulator.querySelector("[data-event-living-costs]").textContent = "—";
        simulator.querySelector("[data-event-lesson]").textContent = "Economic conditions can affect assets differently. Use the simulator to explore trade-offs rather than predict the next move.";
        return;
      }
      simulator.querySelector("[data-event-count]").textContent = `Scenario ${state.eventIndex + 1} of ${economicEvents.length}`;
      simulator.querySelector("[data-event-title]").textContent = event.title;
      simulator.querySelector("[data-event-category]").textContent = event.category;
      simulator.querySelector("[data-event-description]").textContent = event.description;
      simulator.querySelector("[data-event-stocks]").textContent = `${formatImpact(event.stockShock)} · ${event.stocks}`;
      simulator.querySelector("[data-event-cash]").textContent = `${formatImpact(event.cashShock)} · ${event.cash}`;
      simulator.querySelector("[data-event-housing]").textContent = `${formatImpact(event.housingShock)} · ${event.realEstate}`;
      simulator.querySelector("[data-event-living-costs]").textContent = `${formatImpact(event.livingCostShock)} · ${event.livingCosts}`;
      simulator.querySelector("[data-event-lesson]").textContent = event.lesson;
    };
    const renderEventLibrary = () => {
      const library = simulator.querySelector("[data-event-library]");
      economicEvents.forEach((event, index) => {
        const card = document.createElement("article");
        card.className = "event-library-card";
        const heading = document.createElement("div");
        heading.className = "event-library-heading";
        const title = document.createElement("h4");
        title.textContent = `${String(index + 1).padStart(2, "0")} · ${event.title}`;
        const category = document.createElement("span");
        category.textContent = event.category;
        heading.append(title, category);
        const description = document.createElement("p");
        description.textContent = event.description;
        const impacts = document.createElement("dl");
        impacts.className = "event-library-impacts";
        [["Stocks", event.stockShock, event.stocks], ["Cash purchasing power", event.cashShock, event.cash], ["Real estate", event.housingShock, event.realEstate], ["Living costs", event.livingCostShock, event.livingCosts]].forEach(([label, change, note]) => {
          const item = document.createElement("div");
          const term = document.createElement("dt");
          term.textContent = `${label} · ${formatImpact(change)}`;
          const detail = document.createElement("dd");
          detail.textContent = note;
          item.append(term, detail);
          impacts.append(item);
        });
        const lesson = document.createElement("p");
        lesson.className = "event-library-lesson";
        lesson.textContent = `Investor lesson: ${event.lesson}`;
        card.append(heading, description, impacts, lesson);
        library.append(card);
      });
    };
    const addCell = (row, value, className = "") => {
      const cell = document.createElement("td");
      cell.textContent = value;
      if (className) cell.className = className;
      row.append(cell);
      return cell;
    };
    const showLearningTip = (title, message) => {
      simulator.querySelector("[data-learning-tip-title]").textContent = title;
      simulator.querySelector("[data-learning-tip]").textContent = message;
    };
    const calculateFinancialMetrics = () => {
      const stockValue = Object.entries(state.holdings).reduce((sum, [ticker, holding]) => sum + holding.shares * state.prices[ticker], 0);
      const propertyValue = state.propertyUnits * state.housingIndex;
      const assetValues = {
        cash: state.cash,
        emergency: state.emergencyFund,
        stocks: stockValue,
        bonds: state.bonds,
        property: propertyValue
      };
      const grossAssets = Object.values(assetValues).reduce((sum, value) => sum + value, 0);
      const netWorth = grossAssets - state.challengeDebt;
      const stockRiskValue = Object.entries(state.holdings).reduce((sum, [ticker, holding]) =>
        sum + holding.shares * state.prices[ticker] * (stocks[ticker].risk === "High" ? 75 : 45), 0);
      const riskWeightedAssets = state.cash * 8 + state.emergencyFund * 3 + stockRiskValue + state.bonds * 25 + propertyValue * 55;
      const concentration = grossAssets > 0
        ? Object.values(assetValues).reduce((sum, value) => sum + Math.pow(value / grossAssets, 2), 0)
        : 0;
      const riskScore = Math.round(Math.min(100, Math.max(0,
        (grossAssets > 0 ? riskWeightedAssets / grossAssets : 0) + concentration * 15 + state.challengeDebt / Math.max(grossAssets, 1) * 50
      )));
      const monthlyPassiveIncome = state.bonds * (0.04 / 12) + propertyValue * (0.05 / 12);
      const monthlyEssentials = essentialMonthlyCost * state.livingCostIndex / 100;
      const freedomProgress = monthlyEssentials > 0 ? Math.min(100, monthlyPassiveIncome / monthlyEssentials * 100) : 0;
      return { stockValue, propertyValue, assetValues, grossAssets, netWorth, riskScore, monthlyPassiveIncome, monthlyEssentials, freedomProgress };
    };
    const updateJourney = (metrics) => {
      const model = { ...metrics, emergencyFund: state.emergencyFund, bondValue: state.bonds, challengesSurvived: state.challengesSurvived };
      const stages = simulator.querySelector("[data-journey-stages]");
      const badges = simulator.querySelector("[data-achievements]");
      stages.replaceChildren();
      badges.replaceChildren();
      let newlyEarned = false;
      const completed = journeyStages.map((stage) => {
        const key = `journey-${stage.id}`;
        const earned = state.achievements[key] === true || stage.complete(model);
        if (earned && state.achievements[key] !== true) {
          state.achievements[key] = true;
          newlyEarned = true;
        }
        return earned;
      });
      const completedCount = completed.filter(Boolean).length;
      const currentIndex = completed.indexOf(false);
      const currentStage = journeyStages[currentIndex];
      simulator.querySelector("[data-current-stage]").textContent = currentStage ? currentStage.title : "Journey complete · Legacy Builder";
      simulator.querySelector("[data-journey-progress]").value = completedCount;
      simulator.querySelector("[data-journey-progress-label]").textContent = `${completedCount} of ${journeyStages.length} stages complete`;
      journeyStages.forEach((stage, index) => {
        const earned = completed[index];
        const current = index === currentIndex;
        const progress = earned ? 100 : Math.round(Math.min(1, Math.max(0, stage.progress(model))) * 100);
        const card = document.createElement("article");
        card.className = `journey-stage-card${earned ? " completed" : ""}${current ? " current" : ""}`;
        const number = document.createElement("span");
        number.className = "journey-stage-number";
        number.textContent = earned ? "✓" : String(index + 1);
        const title = document.createElement("strong");
        title.textContent = stage.title;
        const description = document.createElement("p");
        description.textContent = stage.description;
        const bar = document.createElement("progress");
        bar.max = 100;
        bar.value = progress;
        bar.setAttribute("aria-label", `${stage.title} progress`);
        const status = document.createElement("span");
        status.className = "journey-stage-status";
        status.textContent = earned ? "Badge earned" : current ? "Current stage" : "Up next";
        card.append(number, title, description, bar, status);
        stages.append(card);

        const badge = document.createElement("span");
        badge.className = `journey-badge${earned ? " earned" : ""}`;
        badge.textContent = `${earned ? "★" : "☆"} ${stage.title}`;
        badges.append(badge);
      });
      return newlyEarned;
    };
    const updateFinancialAnalysis = (metrics, positions) => {
      const analysis = simulator.querySelector("[data-portfolio-analysis]");
      analysis.replaceChildren();
      const insight = (text) => {
        const paragraph = document.createElement("p");
        paragraph.textContent = text;
        analysis.append(paragraph);
      };
      const emergencyRatio = Math.min(100, state.emergencyFund / emergencyFundTarget * 100);
      insight(state.emergencyFund >= emergencyFundTarget
        ? "Your emergency fund has reached the simulator's three-month reserve target. Keep in mind that real-life needs vary by household."
        : `Your reserve is ${emergencyRatio.toFixed(0)}% of the $12,000 learning target. Accessible savings can help cover unexpected costs without selling investments.`);
      if (positions.length) {
        const stockValue = metrics.stockValue;
        const largest = positions.reduce((current, position) => position[1].value > current[1].value ? position : current);
        const largestShare = stockValue > 0 ? largest[1].value / stockValue * 100 : 0;
        insight(`You hold ${positions.length} fictional stock${positions.length === 1 ? "" : "s"}. ${stocks[largest[0]].name} is ${largestShare.toFixed(1)}% of your stock allocation; concentration can magnify company-specific moves.`);
      } else {
        insight("You have no stock positions yet. Stocks are one optional part of the journey, alongside reserves, bonds, and property.");
      }
      if (state.bonds || metrics.propertyValue) {
        insight(`Your bonds and property currently estimate ${money(metrics.monthlyPassiveIncome)} in monthly passive income. The model uses simple yield assumptions and does not include vacancies, fees, taxes, or changing rates.`);
      } else {
        insight("You do not yet hold bonds or property, so the simulator currently estimates no recurring passive income.");
      }
      if (state.challengeDebt > 0) insight(`A simulated challenge left ${money(state.challengeDebt)} unpaid. Reducing debt can improve net worth and future resilience.`);
      else if (state.challengesFaced > 0) insight(`You have fully covered ${state.challengesSurvived} of ${state.challengesFaced} simulated employment challenges.`);
      const buys = state.transactions.filter((transaction) => transaction.side === "buy").length;
      const sells = state.transactions.length - buys;
      insight(state.transactions.length
        ? `Your stock-trading history shows ${buys} buy${buys === 1 ? "" : "s"} and ${sells} sell${sells === 1 ? "" : "s"}. Wealth-building also includes savings, risk management, and income—not trading activity alone.`
        : "You have not traded stocks yet. You can make progress on your financial foundation before investing.");
      insight(`${metrics.freedomProgress.toFixed(1)}% of the current $${Math.round(metrics.monthlyEssentials).toLocaleString()} monthly essential-cost benchmark is covered by modeled passive income.`);
    };
    const render = () => {
      const metrics = calculateFinancialMetrics();
      const profitLoss = metrics.netWorth - 100000;
      const performance = (profitLoss / 100000) * 100;
      const positions = Object.entries(state.holdings)
        .filter(([, holding]) => holding.shares > 0)
        .map(([ticker, holding]) => [ticker, { ...holding, value: holding.shares * state.prices[ticker], ticker }]);
      simulator.querySelector("[data-total-value]").textContent = money(metrics.netWorth);
      simulator.querySelector("[data-cash-balance]").textContent = money(state.cash);
      simulator.querySelector("[data-emergency-balance]").textContent = money(state.emergencyFund);
      simulator.querySelector("[data-emergency-summary]").textContent = `${money(emergencyFundTarget)} target · 3-month reserve`;
      simulator.querySelector("[data-passive-income]").textContent = money(metrics.monthlyPassiveIncome);
      simulator.querySelector("[data-passive-earned]").textContent = `${money(state.passiveIncomeEarned)} earned in this simulation`;
      const pnl = simulator.querySelector("[data-total-pnl]");
      pnl.textContent = signedMoney(profitLoss);
      pnl.className = movementClass(profitLoss);
      const performanceOutput = simulator.querySelector("[data-performance]");
      performanceOutput.textContent = `${performance > 0 ? "+" : ""}${performance.toFixed(2)}% since starting`;
      performanceOutput.className = movementClass(performance);
      simulator.querySelector("[data-market-day]").textContent = String(state.marketDay);
      updateEventDisplay();
      simulator.querySelector("[data-risk-score]").textContent = `${metrics.riskScore}/100`;
      simulator.querySelector("[data-risk-detail]").textContent = `${metrics.riskScore}% modeled risk · lower is safer`;
      simulator.querySelector("[data-freedom-progress]").textContent = `${metrics.freedomProgress.toFixed(1)}%`;
      simulator.querySelector("[data-freedom-progress-bar]").value = metrics.freedomProgress;
      simulator.querySelector("[data-freedom-detail]").textContent = `${money(metrics.monthlyPassiveIncome)} of ${money(metrics.monthlyEssentials)} monthly essentials covered`;
      simulator.querySelector("[data-challenges-survived]").textContent = String(state.challengesSurvived);
      simulator.querySelector("[data-challenges-faced]").textContent = `${state.challengesFaced} faced · ${state.challengeStreak} consecutive covered · ${money(state.challengeDebt)} unpaid`;
      const emergencyProgress = simulator.querySelector("[data-emergency-progress]");
      emergencyProgress.value = Math.min(state.emergencyFund, emergencyFundTarget);
      simulator.querySelector("[data-emergency-progress-label]").textContent = `${money(state.emergencyFund)} of ${money(emergencyFundTarget)}`;
      simulator.querySelector("[data-allocation-total]").textContent = `${money(metrics.grossAssets)} in assets`;
      Object.entries(metrics.assetValues).forEach(([asset, value]) => {
        const allocation = metrics.grossAssets > 0 ? value / metrics.grossAssets * 100 : 0;
        simulator.querySelector(`[data-allocation-value="${asset}"]`).textContent = `${money(value)} · ${allocation.toFixed(1)}%`;
        simulator.querySelector(`[data-allocation-progress="${asset}"]`).value = allocation;
      });
      const newlyEarned = updateJourney(metrics);
      updateFinancialAnalysis(metrics, positions);

      const marketRows = simulator.querySelector("[data-market-rows]");
      marketRows.replaceChildren();
      const dailyMovements = Object.keys(stocks).map((ticker) => ({ ticker, change: movementPercent(ticker) }));
      dailyMovements.forEach(({ ticker, change }) => {
        const row = document.createElement("tr");
        addCompanyCell(row, ticker);
        addCell(row, money(state.prices[ticker]));
        addCell(row, `${change > 0 ? "+" : ""}${change.toFixed(2)}%`, movementClass(change));
        addCell(row, String(state.holdings[ticker]?.shares || 0));
        marketRows.append(row);
      });

      const averageChange = dailyMovements.reduce((sum, item) => sum + item.change, 0) / dailyMovements.length;
      const best = dailyMovements.reduce((current, item) => item.change > current.change ? item : current);
      const worst = dailyMovements.reduce((current, item) => item.change < current.change ? item : current);
      simulator.querySelector("[data-market-summary]").textContent = state.marketDay === 1
        ? "Starting prices are illustrative. Advance the month to generate the first economic scenario and income period."
        : `The six-stock watchlist moved an average of ${averageChange > 0 ? "+" : ""}${averageChange.toFixed(2)}% this month. Short-term changes can go either way.`;
      const bestOutput = simulator.querySelector("[data-best-performer]");
      bestOutput.textContent = `${best.ticker} ${best.change > 0 ? "+" : ""}${best.change.toFixed(2)}%`;
      bestOutput.className = movementClass(best.change);
      const worstOutput = simulator.querySelector("[data-worst-performer]");
      worstOutput.textContent = `${worst.ticker} ${worst.change > 0 ? "+" : ""}${worst.change.toFixed(2)}%`;
      worstOutput.className = movementClass(worst.change);
      if (state.eventIndex >= 0) {
        const event = economicEvents[state.eventIndex];
        simulator.querySelector("[data-market-summary]").textContent += ` Scenario ${state.eventIndex + 1}, “${event.title},” also shaped this month's moves.`;
      }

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
      return newlyEarned;
    };
    const updateOrderEstimate = () => {
      const ticker = stockSelect.value;
      const quantity = Number(quantityInput.value);
      simulator.querySelector("[data-order-value]").textContent = money((stocks[ticker] ? state.prices[ticker] : 0) * (Number.isFinite(quantity) && quantity > 0 ? quantity : 0));
    };
    Object.entries(stocks).forEach(([ticker, stock]) => {
      const option = document.createElement("option");
      option.value = ticker;
      option.textContent = `${stock.name} (${ticker}) · ${stock.industry}`;
      stockSelect.append(option);
    });
    renderEventLibrary();
    readState();
    const newAchievementsOnLoad = render();
    if (migrationRequired && saveState()) {
      storageStatus.textContent = "The market now features fictional companies. A new $100,000 portfolio is ready; previous holdings were not transferred.";
      tradeStatus.textContent = "The fictional market has launched. Your previous practice holdings were not transferred.";
    } else if (newAchievementsOnLoad) saveState();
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
      if (side === "buy") {
        const metrics = calculateFinancialMetrics();
        const cashShare = metrics.grossAssets > 0 ? state.cash / metrics.grossAssets : 0;
        if (cashShare < 0.2) {
          showLearningTip("Cash reserve check", `This ${stockName(ticker)} purchase leaves ${(cashShare * 100).toFixed(1)}% of gross assets in available cash. Consider your emergency reserve and flexibility.`);
        } else if (stocks[ticker].risk === "High") {
          showLearningTip("Company risk label", `${stockName(ticker)} has a high fictional risk label. A label is not a forecast; compare the trade with your emergency fund and other assets.`);
        } else {
          showLearningTip("After a buy", `You added ${stockName(ticker)}. Review its share of your holdings and the reason for the trade before making another decision.`);
        }
      } else {
        showLearningTip("After a sale", `You sold ${stockName(ticker)}. Notice how the sale changed your cash reserve and company mix; real-world trades can also involve fees and taxes.`);
      }
      saveState();
    });
    const wealthError = simulator.querySelector("[data-wealth-error]");
    const wealthStatus = simulator.querySelector("[data-wealth-status]");
    simulator.querySelectorAll("[data-wealth-form]").forEach((form) => {
      form.addEventListener("submit", (event) => {
        event.preventDefault();
        wealthError.textContent = "";
        wealthStatus.textContent = "";
        const type = form.dataset.wealthForm;
        const amount = Number(form.elements.amount.value);
        const action = event.submitter?.value;
        if (!Number.isFinite(amount) || amount <= 0 || amount > 1000000000) {
          wealthError.textContent = "Enter an amount greater than $0 and no more than $1,000,000,000.";
          form.elements.amount.focus();
          return;
        }
        if (type === "emergency" && action === "add") {
          if (amount > state.cash) {
            wealthError.textContent = "There is not enough available cash to add that amount to your emergency fund.";
            return;
          }
          state.cash -= amount;
          state.emergencyFund += amount;
          wealthStatus.textContent = `${money(amount)} moved to your emergency fund. Net worth is unchanged by this transfer.`;
          showLearningTip("Protect your foundation", "A reserve can help cover unexpected costs without selling investments at an inconvenient time. Choose a target that reflects your own circumstances.");
        } else if (type === "emergency" && action === "withdraw") {
          if (amount > state.emergencyFund) {
            wealthError.textContent = `Your emergency fund balance is ${money(state.emergencyFund)}.`;
            return;
          }
          state.emergencyFund -= amount;
          state.cash += amount;
          wealthStatus.textContent = `${money(amount)} moved from your emergency fund to available cash.`;
          showLearningTip("Emergency fund withdrawal", "Using a reserve for an unexpected need is one reason to keep it accessible. Consider rebuilding it when appropriate.");
        } else if (type === "bonds" && action === "buy") {
          if (amount > state.cash) {
            wealthError.textContent = "There is not enough available cash for this bond investment.";
            return;
          }
          state.cash -= amount;
          state.bonds += amount;
          wealthStatus.textContent = `${money(amount)} invested in simulated bonds.`;
          showLearningTip("Bond income", "The simulator uses a fixed illustrative coupon. Real bond prices, yields, issuer risk, and interest-rate sensitivity can vary.");
        } else if (type === "bonds" && action === "sell") {
          if (amount > state.bonds) {
            wealthError.textContent = `Your simulated bond balance is ${money(state.bonds)}.`;
            return;
          }
          state.bonds -= amount;
          state.cash += amount;
          wealthStatus.textContent = `${money(amount)} of simulated bonds sold and returned to available cash.`;
          showLearningTip("Rebalancing assets", "Moving from bonds to cash changes your mix of liquidity and modeled income. Consider your goals before reallocating.");
        } else if (type === "property" && action === "buy") {
          if (amount > state.cash) {
            wealthError.textContent = "There is not enough available cash for this property investment.";
            return;
          }
          state.cash -= amount;
          state.propertyUnits += amount / state.housingIndex;
          state.propertyCostBasis += amount;
          wealthStatus.textContent = `${money(amount)} invested in the fictional property pool.`;
          showLearningTip("Property ownership", "The property pool can change in value and may generate rent in this model. Real property also involves maintenance, fees, vacancies, and liquidity constraints.");
        } else if (type === "property" && action === "sell") {
          const currentPropertyValue = state.propertyUnits * state.housingIndex;
          if (amount > currentPropertyValue || amount <= 0) {
            wealthError.textContent = `Your current simulated property value is ${money(currentPropertyValue)}.`;
            return;
          }
          const unitsSold = amount / state.housingIndex;
          const basisSold = state.propertyUnits > 0 ? state.propertyCostBasis * (unitsSold / state.propertyUnits) : 0;
          state.propertyUnits -= unitsSold;
          state.propertyCostBasis -= basisSold;
          state.cash += amount;
          wealthStatus.textContent = `${money(amount)} of property value sold and returned to available cash.`;
          showLearningTip("Property sale", "Selling property reduces your exposure and estimated rent. Consider that real property can take time and incur costs to sell.");
        } else {
          wealthError.textContent = "Choose a valid action for this financial tool.";
          return;
        }
        render();
        saveState();
      });
    });
    simulator.querySelector("[data-refresh-market]").addEventListener("click", () => {
      state.previousPrices = { ...state.prices };
      state.eventIndex = (state.eventIndex + 1) % economicEvents.length;
      const event = economicEvents[state.eventIndex];
      Object.keys(stocks).forEach((ticker) => {
        const dailyMove = (Math.random() - 0.5) * 0.05;
        state.prices[ticker] = Math.max(1, Math.round(state.prices[ticker] * (1 + dailyMove + event.stockShock / 100) * 100) / 100);
      });
      state.cashPowerIndex = Math.max(1, Math.round(state.cashPowerIndex * (1 + event.cashShock / 100) * 100) / 100);
      state.housingIndex = Math.max(1, Math.round(state.housingIndex * (1 + event.housingShock / 100) * 100) / 100);
      state.livingCostIndex = Math.max(1, Math.round(state.livingCostIndex * (1 + event.livingCostShock / 100) * 100) / 100);
      state.marketDay++;
      let challengeMessage = "";
      if (event.category === "Employment crisis") {
        state.challengesFaced++;
        let shortfall = challengeCost;
        const reserveUsed = Math.min(state.emergencyFund, shortfall);
        state.emergencyFund -= reserveUsed;
        shortfall -= reserveUsed;
        const cashUsed = Math.min(state.cash, shortfall);
        state.cash -= cashUsed;
        shortfall -= cashUsed;
        if (shortfall === 0) {
          state.challengesSurvived++;
          state.challengeStreak++;
          challengeMessage = ` You covered a ${money(challengeCost)} surprise expense and survived the challenge.`;
        } else {
          state.challengeStreak = 0;
          state.challengeDebt += shortfall;
          challengeMessage = ` The ${money(challengeCost)} surprise expense left ${money(shortfall)} unpaid.`;
        }
      }
      const currentPropertyValue = state.propertyUnits * state.housingIndex;
      const monthlyIncome = state.bonds * (0.04 / 12) + currentPropertyValue * (0.05 / 12);
      state.passiveIncomeEarned += monthlyIncome;
      const debtPayment = Math.min(state.challengeDebt, monthlyIncome);
      state.challengeDebt -= debtPayment;
      state.cash += monthlyIncome - debtPayment;
      const debtMessage = debtPayment > 0 ? ` ${money(debtPayment)} of income went toward challenge debt.` : "";
      tradeStatus.textContent = `Simulated month ${state.marketDay}: ${event.title}.${challengeMessage} Passive income earned: ${money(monthlyIncome)}.${debtMessage}`;
      const eventTips = {
        "Asset bubble": "Fast price gains can encourage investors to chase a trend. Compare expectations with evidence and think about concentration.",
        "Market crash": "A sharp simulated decline is a chance to review risk and time horizon, not a forecast or an automatic instruction to trade.",
        "Inflation shock": "The nominal cash balance stays the same while the purchasing-power index changes. Consider how rising costs affect real value.",
        "Housing boom": "A rising housing index does not mean every property is affordable or easy to sell. Keep the index separate from your stock portfolio.",
        "Housing collapse": "The housing index can fall in this model. Assets can decline as well as rise, and borrowing can amplify the effect.",
        "Technology revolution": "New technology can create opportunities and disruption at the same time. Picking future winners is uncertain.",
        "Credit freeze": "When borrowing becomes harder, households and businesses may feel pressure. Cash flexibility and debt exposure matter.",
        "Productivity boom": "Higher output can support growth over time, though gains may reach businesses, workers, and customers differently.",
        "Employment crisis": "Market assets are only one part of financial wellbeing. Emergency savings can help with income uncertainty."
      };
      showLearningTip(`${event.category} scenario`, event.category === "Employment crisis"
        ? `A $${challengeCost.toLocaleString()} unexpected expense tested your emergency fund and available cash. Review how much reserve you want to maintain.`
        : eventTips[event.category] || "Use this fictional scenario to reflect on risk, diversification, and your time horizon.");
      simulator.querySelector("[data-decision-feedback]").textContent = "Choose a reflection to see a learning prompt. There is no single right answer.";
      simulator.querySelectorAll("[data-event-choice]").forEach((button) => button.classList.remove("selected"));
      render();
      saveState();
    });
    const decisionPrompts = {
      plan: "A plan tied to your goals can help you avoid impulsive reactions. Check that the plan still fits your time horizon and ability to handle losses.",
      risk: "Reviewing concentration, cash needs, and how much loss you could tolerate can make a decision more informed. Diversification cannot remove all risk.",
      learn: "Taking time to understand the event and your assumptions is a valid response. Simulated headlines are not a forecast of real markets."
    };
    simulator.querySelectorAll("[data-event-choice]").forEach((button) => {
      button.addEventListener("click", () => {
        simulator.querySelectorAll("[data-event-choice]").forEach((choice) => choice.classList.toggle("selected", choice === button));
        simulator.querySelector("[data-decision-feedback]").textContent = decisionPrompts[button.dataset.eventChoice];
      });
    });
    simulator.querySelector("[data-reset-portfolio]").addEventListener("click", () => {
      if (!window.confirm("Reset the entire journey, including virtual cash, emergency fund, stocks, bonds, property, income, challenges, badges, and history?")) return;
      state = freshState();
      tradeError.textContent = "";
      tradeStatus.textContent = "Financial Freedom Journey reset. Your virtual starting cash is $100,000.";
      wealthError.textContent = "";
      wealthStatus.textContent = "";
      simulator.querySelector("[data-decision-feedback]").textContent = "Choose a reflection to see a learning prompt. There is no single right answer.";
      simulator.querySelectorAll("[data-event-choice]").forEach((button) => button.classList.remove("selected"));
      showLearningTip("A fresh start", "Your journey, assets, and progress have reset. Start with a safety reserve or explore the fictional companies.");
      render();
      saveState();
    });
  }
})();
