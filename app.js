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
})();
