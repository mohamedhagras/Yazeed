(function(){
  var nav=document.querySelector(".motion-nav");
  var navLinks=document.getElementById("primaryNavLinks");
  if(!nav||!navLinks)return;

  var path=(window.location.pathname.split("/").pop()||"index.html").toLowerCase();
  if(path!=="radio.html"){
    var persistentBanner=document.createElement("aside");
    persistentBanner.className="global-radio-banner";
    persistentBanner.id="globalRadioBanner";
    persistentBanner.hidden=true;
    persistentBanner.innerHTML='<button class="global-radio-open" type="button"><span class="global-radio-mark" aria-hidden="true">◉</span><span class="global-radio-copy"><span>مشغل الإذاعة</span><strong id="globalRadioStation">إذاعة القرآن الكريم</strong></span></button><button class="global-radio-play" id="globalRadioPlay" type="button" aria-label="تشغيل">تشغيل</button><button class="global-radio-stop" id="globalRadioStop" type="button" aria-label="إيقاف">إيقاف</button><audio id="globalRadioAudio" preload="none"></audio>';
    document.body.appendChild(persistentBanner);

    var radioChannel=("BroadcastChannel" in window)?new BroadcastChannel("tazawwadu-radio-player"):null;
    var currentState="stopped";
    var stationName="إذاعة القرآن الكريم";
    var stationSource="";
    var globalAudio=document.getElementById("globalRadioAudio");
    var resumeIntent=false;
    var resumeStateApplied=false;
    try{
      resumeIntent=sessionStorage.getItem("tazawwadu-radio-resume-intent")==="playing";
    }catch(error){
      console.warn("تعذّر قراءة نية استئناف الإذاعة.",error);
    }

    function readPersistentState(){
      try{
        var saved=JSON.parse(localStorage.getItem("tazawwadu-radio-persistent-state")||"null");
        if(saved&&typeof saved.name==="string")stationName=saved.name;
        if(saved&&["playing","paused","stopped"].indexOf(saved.state)>=0){
          currentState=saved.state==="playing"&&!globalAudio.paused?"playing":"paused";
          if(saved.state==="stopped")currentState="stopped";
        }
        if(saved&&saved.station&&typeof saved.station.src==="string")stationSource=saved.station.src;
        if(!saved){
          var last=JSON.parse(localStorage.getItem("tazawwadu-radio-last-station")||"null");
          if(last&&typeof last.name==="string"){
            stationName=last.name;
            currentState="paused";
            stationSource=last.src||"";
          }
        }
        if(!saved||!stationSource){
          var last=JSON.parse(localStorage.getItem("tazawwadu-radio-last-station")||"null");
          if(last&&typeof last.src==="string"){
            stationSource=last.src;
            if(!stationName||stationName==="إذاعة القرآن الكريم")stationName=last.name||stationName;
          }
        }
        if(resumeIntent&&stationSource&&!resumeStateApplied){
          currentState="playing";
          resumeStateApplied=true;
        }
      }catch(error){console.warn("تعذّرت قراءة حالة الإذاعة المحفوظة.",error);}
    }
    function savePersistentState(state,resume){
      currentState=state;
      try{
        localStorage.setItem("tazawwadu-radio-persistent-state",JSON.stringify({
          state:state,
          name:stationName,
          station:stationSource?{src:stationSource,name:stationName}:null,
          updatedAt:Date.now()
        }));
      }catch(error){
        console.warn("تعذّر حفظ حالة الإذاعة.",error);
      }
      try{
        resumeIntent=resume;
        sessionStorage.setItem("tazawwadu-radio-resume-intent",resume?"playing":state);
      }catch(error){
        console.warn("تعذّر حفظ نية استئناف الإذاعة لهذه الجلسة.",error);
      }
    }
    function paintPersistentBanner(){
      readPersistentState();
      persistentBanner.hidden=currentState==="stopped";
      document.body.classList.toggle("has-global-radio",!persistentBanner.hidden);
      document.getElementById("globalRadioStation").textContent=stationName;
      var play=document.getElementById("globalRadioPlay");
      var playing=currentState==="playing";
      play.textContent=playing?"إيقاف مؤقت":"استئناف";
      play.setAttribute("aria-label",playing?"إيقاف مؤقت":"استئناف البث");
    }
    function broadcastRadio(type){
      if(radioChannel)radioChannel.postMessage({type:type,token:""});
    }
    document.getElementById("globalRadioPlay").addEventListener("click",function(){
      if(currentState==="playing"){
        broadcastRadio("request_pause");
        globalAudio.pause();
        savePersistentState("paused",false);
      }else{
        broadcastRadio("request_play");
        if(!globalAudio.src&&stationSource)globalAudio.src=stationSource;
        if(globalAudio.src){
          globalAudio.play().then(function(){
            savePersistentState("playing",true);
            paintPersistentBanner();
          }).catch(function(){
            savePersistentState("paused",false);
            paintPersistentBanner();
          });
          currentState="paused";
          paintPersistentBanner();
        }
      }
      if(!globalAudio.src)paintPersistentBanner();
    });
    document.getElementById("globalRadioStop").addEventListener("click",function(){
      broadcastRadio("request_stop");
      globalAudio.pause();
      globalAudio.removeAttribute("src");
      globalAudio.load();
      stationSource="";
      savePersistentState("stopped",false);
      paintPersistentBanner();
    });
    persistentBanner.querySelector(".global-radio-open").addEventListener("click",function(){
      window.location.href="radio.html";
    });
    if(radioChannel){
      radioChannel.addEventListener("message",function(event){
        var message=event.data||{};
        if(message.type==="playing"){savePersistentState("playing",true);paintPersistentBanner();}
        if(message.type==="paused"){savePersistentState("paused",false);paintPersistentBanner();}
        if(message.type==="closed"){savePersistentState("stopped",false);paintPersistentBanner();}
      });
    }
    window.addEventListener("storage",paintPersistentBanner);
    globalAudio.addEventListener("playing",function(){
      savePersistentState("playing",true);
      paintPersistentBanner();
    });
    globalAudio.addEventListener("pause",function(){
      if(globalAudio.src&&currentState==="playing"){
        savePersistentState("paused",true);
        paintPersistentBanner();
      }
    });
    paintPersistentBanner();
    if(resumeIntent&&stationSource){
      globalAudio.src=stationSource;
      globalAudio.play().then(function(){
        savePersistentState("playing",true);
        paintPersistentBanner();
      }).catch(function(){
        savePersistentState("paused",false);
        paintPersistentBanner();
      });
    }
  }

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

  var path=(window.location.pathname.split("/").pop()||"index.html").toLowerCase();
  var bottomNav=document.createElement("nav");
  bottomNav.className="mobile-bottom-nav";
  bottomNav.setAttribute("aria-label","تنقل الموبايل");
  bottomNav.innerHTML=
    '<a class="mobile-bottom-link '+(path==="index.html"?'is-active':'')+'" href="index.html#home" data-mobile-nav="home"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3.5 10 8.5-7 8.5 7v10.5h-6v-6h-5v6h-6z"/></svg><span>الرئيسية</span></a>'+
    '<a class="mobile-bottom-link '+(path==="quran.html"?'is-active':'')+'" href="quran.html" data-mobile-nav="quran"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6.5C9.5 4.7 6.2 4.5 3.5 5.5v14c3-1.2 6-.8 8.5 1 2.5-1.8 5.5-2.2 8.5-1v-14c-2.7-1-6-.8-8.5 1zM12 6.5v14"/></svg><span>المصحف</span></a>'+
    '<a class="mobile-bottom-link '+(path==="adhkar.html"?'is-active':'')+'" href="adhkar.html" data-mobile-nav="adhkar"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2"/></svg><span>الأذكار</span></a>'+
    '<a class="mobile-bottom-link '+(path==="radio.html"?'is-active':'')+'" href="radio.html" data-mobile-nav="radio"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9zM17 9a4 4 0 0 1 0 6M19.5 6.5a8 8 0 0 1 0 11"/></svg><span>الإذاعة</span></a>';
  var menuToggle=document.getElementById("navMenuToggle");
  if(menuToggle){
    menuToggle.classList.add("mobile-bottom-link","mobile-more-toggle");
    menuToggle.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg><span>المزيد</span>';
    bottomNav.appendChild(menuToggle);
  }
  document.body.appendChild(bottomNav);

  var desktopAccount=document.createElement("button");
  desktopAccount.type="button";
  desktopAccount.className="desktop-account-trigger";
  desktopAccount.setAttribute("aria-label","فتح حسابي");
  desktopAccount.textContent="حسابي";
  var radioLink=navLinks.querySelector(".radio-nav-toggle");
  if(radioLink)navLinks.insertBefore(desktopAccount,radioLink);
  else navLinks.appendChild(desktopAccount);

  var accountDialog=document.createElement("dialog");
  accountDialog.className="account-dialog";
  accountDialog.setAttribute("aria-labelledby","accountTitle");
  accountDialog.innerHTML=
    '<form class="account-panel" id="accountPanel">'+
      '<div class="site-search-heading"><h2 id="accountTitle">حسابك</h2><button class="account-close" type="button" aria-label="إغلاق نافذة الحساب">إغلاق</button></div>'+
      '<div class="account-guest" id="accountGuest">'+
        '<div class="account-tabs" role="tablist" aria-label="إدارة الحساب">'+
          '<button type="button" class="account-tab is-active" data-account-mode="login" role="tab" aria-selected="true">تسجيل الدخول</button>'+
          '<button type="button" class="account-tab" data-account-mode="register" role="tab" aria-selected="false">إنشاء حساب</button>'+
        '</div>'+
        '<label>البريد الإلكتروني<input id="accountEmail" type="email" autocomplete="email" required></label>'+
        '<label class="account-name-field" id="accountNameField" hidden>الاسم<input id="accountName" type="text" autocomplete="name"></label>'+
        '<label>كلمة المرور<input id="accountPassword" type="password" autocomplete="current-password" minlength="6" required></label>'+
        '<p class="account-status" id="accountStatus" role="status"></p>'+
        '<button class="account-submit" id="accountSubmit" type="submit">تسجيل الدخول</button>'+
        '<p class="account-local-note">حساب تجريبي محلي لهذا الإصدار؛ لا تستخدم كلمة مرور مستخدمة في مواقع أخرى.</p>'+
      '</div>'+
      '<div class="account-signed-in" id="accountSignedIn" hidden>'+
        '<div class="account-avatar" id="accountAvatar" aria-hidden="true">ي</div>'+
        '<strong id="accountDisplayName"></strong>'+
        '<span id="accountDisplayEmail"></span>'+
        '<button class="account-logout" id="accountLogout" type="button">تسجيل الخروج</button>'+
      '</div>'+
    '</form>';
  document.body.appendChild(accountDialog);

  var accountMode="login";
  var accountEmail=accountDialog.querySelector("#accountEmail");
  var accountName=accountDialog.querySelector("#accountName");
  var accountPassword=accountDialog.querySelector("#accountPassword");
  var accountStatus=accountDialog.querySelector("#accountStatus");
  var accountGuest=accountDialog.querySelector("#accountGuest");
  var accountSignedIn=accountDialog.querySelector("#accountSignedIn");
  var accountNameField=accountDialog.querySelector("#accountNameField");
  var accountSubmit=accountDialog.querySelector("#accountSubmit");

  function readProfile(){
    try{return JSON.parse(localStorage.getItem("tazawwadu-account-profile")||"null");}catch(error){return null;}
  }
  function writeProfile(profile){
    try{localStorage.setItem("tazawwadu-account-profile",JSON.stringify(profile));return true;}catch(error){return false;}
  }
  async function hashPassword(password){
    if(window.crypto&&window.crypto.subtle){
      var data=new TextEncoder().encode(password);
      var digest=await window.crypto.subtle.digest("SHA-256",data);
      return Array.from(new Uint8Array(digest)).map(function(byte){return byte.toString(16).padStart(2,"0");}).join("");
    }
    return "local-"+password.length+"-"+password.split("").reverse().join("");
  }
  function paintAccount(){
    var profile=readProfile();
    accountGuest.hidden=!!profile;
    accountSignedIn.hidden=!profile;
    var accountTrigger=document.querySelector(".mobile-account-trigger");
    var desktopAccountTrigger=document.querySelector(".desktop-account-trigger");
    if(profile){
      accountDialog.querySelector("#accountDisplayName").textContent=profile.name;
      accountDialog.querySelector("#accountDisplayEmail").textContent=profile.email;
      accountDialog.querySelector("#accountAvatar").textContent=(profile.name||"م").trim().charAt(0);
      if(accountTrigger)accountTrigger.classList.add("is-active");
      if(desktopAccountTrigger)desktopAccountTrigger.classList.add("is-active");
    }else{
      if(accountTrigger)accountTrigger.classList.remove("is-active");
      if(desktopAccountTrigger)desktopAccountTrigger.classList.remove("is-active");
    }
  }
  function setAccountMode(mode){
    accountMode=mode;
    accountDialog.querySelectorAll(".account-tab").forEach(function(tab){
      var active=tab.getAttribute("data-account-mode")===mode;
      tab.classList.toggle("is-active",active);
      tab.setAttribute("aria-selected",String(active));
    });
    accountNameField.hidden=mode==="login";
    accountPassword.setAttribute("autocomplete",mode==="login"?"current-password":"new-password");
    accountSubmit.textContent=mode==="login"?"تسجيل الدخول":"إنشاء حساب";
    accountStatus.textContent="";
  }
  accountDialog.querySelectorAll(".account-tab").forEach(function(tab){
    tab.addEventListener("click",function(){setAccountMode(tab.getAttribute("data-account-mode"));});
  });
  accountDialog.querySelector(".account-close").addEventListener("click",function(){accountDialog.close();});
  desktopAccount.addEventListener("click",function(){
    paintAccount();
    accountDialog.showModal();
  });
  accountDialog.querySelector("#accountLogout").addEventListener("click",function(){
    try{localStorage.removeItem("tazawwadu-account-profile");}catch(error){}
    paintAccount();
  });
  accountDialog.addEventListener("click",function(event){if(event.target===accountDialog)accountDialog.close();});
  accountDialog.querySelector("#accountPanel").addEventListener("submit",async function(event){
    event.preventDefault();
    var email=accountEmail.value.trim().toLowerCase();
    var name=accountName.value.trim();
    var password=accountPassword.value;
    if(!email||!password||(accountMode==="register"&&!name)){
      accountStatus.textContent="أكمل الحقول المطلوبة.";
      return;
    }
    if(accountMode==="register"){
      var passwordHash=await hashPassword(password);
      var profile={name:name,email:email,passwordHash:passwordHash,passwordVersion:1,createdAt:new Date().toISOString()};
      if(!writeProfile(profile)){
        accountStatus.textContent="تعذّر حفظ الحساب على هذا الجهاز.";
        return;
      }
      accountStatus.textContent="تم إنشاء الحساب المحلي بنجاح.";
      accountPassword.value="";
      paintAccount();
      return;
    }
    var profile=readProfile();
    if(!profile||profile.email!==email){
      accountStatus.textContent="لا يوجد حساب بهذه البيانات على هذا الجهاز.";
      return;
    }
    var passwordHash=await hashPassword(password);
    if(profile.passwordHash&&profile.passwordHash!==passwordHash){
      accountStatus.textContent="كلمة المرور غير صحيحة.";
      return;
    }
    accountStatus.textContent="تم تسجيل الدخول.";
  });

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

  paintAccount();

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
