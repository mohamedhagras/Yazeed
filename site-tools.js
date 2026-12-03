(function(){
  var nav=document.querySelector(".motion-nav");
  var navLinks=document.getElementById("primaryNavLinks");
  if(!nav||!navLinks)return;

  var destinations=[
    {title:"الرئيسية",description:"الصفحة الرئيسية والزاد اليومي",url:"index.html#home",keywords:"الرئيسية اليوم"},
    {title:"ورد القرآن اليومي",description:"الورد اليومي في الصفحة الرئيسية",url:"index.html#quran",keywords:"قرآن ورد يومي"},
    {title:"المصحف الشريف",description:"قراءة صفحات القرآن الكريم",url:"quran.html",keywords:"قرآن مصحف قراءة"},
    {title:"أذكار الصباح",description:"الأذكار والتقدم اليومي",url:"adhkar.html?period=morning",keywords:"ذكر أذكار صباح"},
    {title:"أذكار المساء",description:"الأذكار والتقدم اليومي",url:"adhkar.html?period=evening",keywords:"ذكر أذكار مساء"},
    {title:"الأحاديث",description:"بحث وتصنيف الأحاديث",url:"hadith.html",keywords:"حديث السنة"},
    {title:"المنشورات",description:"مكتبة المنشورات",url:"posts.html",keywords:"منشورات"},
    {title:"الريل",description:"مكتبة الفيديوهات",url:"reels.html",keywords:"ريل فيديو"},
    {title:"الإذاعة",description:"المحطات والبثوث الصوتية",url:"radio.html",keywords:"إذاعة بث راديو"},
    {title:"القرآن الكريم — بثوث",description:"محطات القرآن والتلاوات",url:"radio.html#radioQuranStations",keywords:"قرآن تلاوات"},
    {title:"حديث وعلوم شرعية — بثوث",description:"محطات الحديث والعلوم الشرعية",url:"radio.html#radioHadithStations",keywords:"حديث علوم شرعية"},
    {title:"قصص وسيرة — بثوث",description:"محطات القصص والسيرة",url:"radio.html#radioStoriesStations",keywords:"قصص سيرة"},
    {title:"تحليل البيانات",description:"أدوات قراءة وتحليل الملفات",url:"data-analysis.html",keywords:"تحليل بيانات ملفات"}
  ];
  var stationEntries=[
    ["قصص الأنبياء","قصص وسيرة","قصص أنبياء","radioStoriesStations"],["صور من حياة الصحابة","قصص وسيرة","صحابة","radioStoriesStations"],["المختصر في السيرة النبوية","قصص وسيرة","سيرة","radioStoriesStations"],["في ظلال السيرة النبوية","قصص وسيرة","سيرة","radioStoriesStations"],
    ["رياض الصالحين","حديث وعلوم شرعية","حديث","radioHadithStations"],["الرقية الشرعية","حديث وعلوم شرعية","رقية","radioHadithStations"],
    ["تلاوات خاشعة","القرآن الكريم","تلاوة قرآن","radioQuranStations"],["إذاعة القرآن الكريم - مصر","القرآن الكريم","قرآن مصر","radioQuranStations"],["إذاعة القرآن الكريم - مكة","القرآن الكريم","قرآن مكة","radioQuranStations"]
  ];
  var trigger=document.createElement("button");
  trigger.className="site-search-toggle";
  trigger.type="button";
  trigger.textContent="بحث";
  trigger.setAttribute("aria-label","بحث في الموقع");
  trigger.title="بحث في الموقع (Ctrl+K)";
  nav.appendChild(trigger);

  var dialog=document.createElement("dialog");
  dialog.className="site-search-dialog";
  dialog.setAttribute("aria-labelledby","siteSearchTitle");
  dialog.innerHTML='<div class="site-search-panel"><div class="site-search-heading"><h2 id="siteSearchTitle">ابحث في الموقع</h2><button class="site-search-close" type="button" aria-label="إغلاق البحث">إغلاق</button></div><label class="site-search-label" for="siteSearchInput">اكتب كلمة أو عبارة</label><input id="siteSearchInput" class="site-search-input" type="search" autocomplete="off" placeholder="مثال: أذكار، السيرة، تلاوة"><p class="site-search-hint">ابحث في الأقسام والمحتوى المتاح على هذا الجهاز.</p><div class="site-search-results" id="siteSearchResults" role="list" aria-live="polite"></div></div>';
  document.body.appendChild(dialog);
  var input=dialog.querySelector("#siteSearchInput");
  var results=dialog.querySelector("#siteSearchResults");
  dialog.querySelector(".site-search-close").addEventListener("click",function(){dialog.close();});

  function normalize(value){
    return String(value||"").toLocaleLowerCase()
      .replace(/[\u064B-\u065F\u0670\u0640]/g,"")
      .replace(/[أإآٱ]/g,"ا")
      .replace(/ى/g,"ي")
      .replace(/\s+/g," ").trim();
  }
  function addResult(item){
    var link=document.createElement("a");
    link.className="site-search-result";
    link.setAttribute("role","listitem");
    link.href=item.url;
    var title=document.createElement("strong");
    title.textContent=item.title;
    var description=document.createElement("span");
    description.textContent=item.description||"";
    link.append(title,description);
    results.appendChild(link);
  }
  function contentItems(){
    var entries=[];
    var data=window.YAZEED_CONTENT||{};
    var pageByType={posts:"posts.html",hadith:"hadith.html",reels:"reels.html"};
    Object.keys(pageByType).forEach(function(type){
      (Array.isArray(data[type])?data[type]:[]).forEach(function(item){
        if(!item||typeof item!=="object")return;
        var title=item.title||item.text||item.body||"محتوى";
        var description=[item.description,item.text,item.body,item.source].filter(Boolean).join(" ");
        entries.push({title:title,description:description,url:pageByType[type]+"?q="+encodeURIComponent(title),search:[title,description,type].join(" ")});
      });
    });
    (Array.isArray(window.YAZEED_ADHKAR_SEARCH)?window.YAZEED_ADHKAR_SEARCH:[]).forEach(function(item){
      entries.push({title:item.title,description:item.text,url:"adhkar.html?period="+item.period+"&q="+encodeURIComponent(item.text),search:[item.title,item.text,item.source].join(" ")});
    });
    return entries;
  }
  function search(){
    var query=normalize(input.value);
    results.replaceChildren();
    var searchable=destinations.map(function(item){return Object.assign({search:[item.title,item.description,item.keywords].join(" ")},item);});
    stationEntries.forEach(function(entry){
      searchable.push({title:entry[0],description:"بث · "+entry[1],url:"radio.html#"+entry[3],search:entry.join(" ")});
    });
    searchable=searchable.concat(contentItems());
    [["vt","آية اليوم","index.html#daily-verse"],["zt","ذكر اليوم","index.html#adhkar"],["dt","دعاء اليوم","index.html#duas"],["qt","اقتباس اليوم","index.html#quotes"]].forEach(function(entry){
      var element=document.getElementById(entry[0]);
      if(element&&element.textContent.trim()){
        searchable.push({title:entry[1],description:element.textContent.trim(),url:entry[2],search:entry[1]+" "+element.textContent});
      }
    });
    document.querySelectorAll("#radioCuratedStations [data-station-name]").forEach(function(button){
      searchable.push({title:button.getAttribute("data-station-name"),description:"بث إذاعي",url:"radio.html#"+(button.closest(".radio-station-group")&&button.closest(".radio-station-group").id||"radioQuranStations"),search:button.getAttribute("data-station-name")});
    });
    var currentPage=Number(document.getElementById("readerPageNumber")&&document.getElementById("readerPageNumber").value);
    var quranText=document.getElementById("readerQuranPage");
    if(quranText&&quranText.textContent.trim()){
      searchable.push({title:"نص صفحة المصحف الحالية",description:"صفحة "+(currentPage||1),url:"quran.html?page="+(currentPage||1),search:quranText.textContent});
    }
    if(!query){
      results.setAttribute("aria-label","روابط سريعة");
      destinations.slice(0,6).forEach(addResult);
      return;
    }
    results.setAttribute("aria-label","نتائج البحث");
    var matches=searchable.filter(function(item){return normalize(item.search).indexOf(query)!==-1;}).slice(0,20);
    if(!matches.length){
      var empty=document.createElement("p");
      empty.className="site-search-empty";
      empty.textContent="لا توجد نتائج مطابقة. جرّب كلمة أخرى أو استخدم بحث الصفحة.";
      results.appendChild(empty);
      addResult({title:"ابحث داخل أذكار الصباح",description:"افتح صفحة الأذكار وفلتر نصوصها ومصادرها",url:"adhkar.html?period=morning&q="+encodeURIComponent(input.value)});
      return;
    }
    matches.forEach(addResult);
  }
  trigger.addEventListener("click",function(){
    dialog.showModal();
    input.focus();
    search();
  });
  input.addEventListener("input",search);
  results.addEventListener("click",function(event){
    if(event.target.closest("a"))dialog.close();
  });
  dialog.addEventListener("click",function(event){if(event.target===dialog)dialog.close();});
  dialog.addEventListener("close",function(){trigger.focus();});
  document.addEventListener("keydown",function(event){
    if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==="k"){
      event.preventDefault();
      if(!dialog.open)trigger.click();
      else input.focus();
    }else if(event.key==="Escape"&&dialog.open){
      dialog.close();
    }
  });

  var resumeCard=document.getElementById("homeQuranResume");
  var resumePageLabel=document.getElementById("homeQuranResumePage");
  var resumeLink=document.getElementById("homeQuranResumeLink");
  if(resumeCard&&resumePageLabel&&resumeLink){
    try{
      var savedPage=Number(localStorage.getItem("tazawwadu-quran-page"));
      if(Number.isInteger(savedPage)&&savedPage>=1&&savedPage<=604){
        resumePageLabel.textContent="آخر موضع قراءة محفوظ: صفحة "+savedPage.toLocaleString("ar-EG")+" من ٦٠٤.";
        resumeLink.href="quran.html?page="+savedPage;
        resumeCard.hidden=false;
      }
    }catch(error){console.error("تعذر استعادة موضع قراءة القرآن المحفوظ.",error);}
  }
})();
