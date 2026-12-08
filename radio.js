(function(){
  var audio=document.getElementById("radioAudio");
  var reactiveAudio=null;
  var activeAudio=audio;
  var panel=document.querySelector(".radio-player-panel");
  var nowPlaying=document.getElementById("radioNowPlaying");
  var status=document.getElementById("radioStatus");
  var playPause=document.getElementById("radioPlayPause");
  var stopButton=document.getElementById("radioStop");
  var lastStationButton=document.getElementById("radioLastStation");
  var volume=document.getElementById("radioVolume");
  var miniPlayer=document.getElementById("radioMiniPlayer");
  var miniStation=document.getElementById("radioMiniStation");
  var miniStatus=document.getElementById("radioMiniStatus");
  var miniPlayPause=document.getElementById("radioMiniPlayPause");
  var miniStop=document.getElementById("radioMiniStop");
  var connectionStatus=document.getElementById("radioConnectionStatus");
  var sleepDuration=document.getElementById("radioSleepDuration");
  var sleepStart=document.getElementById("radioSleepStart");
  var sleepCancel=document.getElementById("radioSleepCancel");
  var sleepStatus=document.getElementById("radioSleepStatus");
  var favoritesSection=document.getElementById("radioFavoritesSection");
  var favoritesGrid=document.getElementById("radioFavoritesGrid");
  var favoritesEmpty=document.getElementById("radioFavoritesEmpty");
  var transcript=document.getElementById("radioTranscript");
  var activeTranscriptionSocket=null;
  var activeStationButton=null;
  var reciterGrid=document.getElementById("radioReciterGrid");
  var reciterStatus=document.getElementById("radioReciterStatus");
  var sunnahPlayer=document.getElementById("sunnahPlayer");
  var sunnahFrame=sunnahPlayer.querySelector("iframe");
  var sunnahUrl="https://saudiatv.sba.sa/Channel-%D9%82%D9%86%D8%A7%D8%A9-%D8%A7%D9%84%D8%B3%D9%86%D8%A9-%D8%A7%D9%84%D9%86%D8%A8%D9%88%D9%8A%D8%A9-5";
  var activeKind="";
  var audioContext=null;
  var analyser=null;
  var waveformFrame=0;
  var waveformBars=Array.prototype.slice.call(document.querySelectorAll("#radioWaveform i"));
  var savedStation=null;
  var shouldResumeStation=false;
  var favoriteStations=[];
  var sleepTimeout=0;
  var sleepInterval=0;
  var sleepEndAt=0;

  var savedVolume=0.8;
  try{
    var storedVolume=Number(localStorage.getItem("tazawwadu-radio-volume"));
    if(Number.isFinite(storedVolume))savedVolume=Math.max(0,Math.min(1,storedVolume));
  }catch(error){}
  try{
    shouldResumeStation=sessionStorage.getItem("tazawwadu-radio-resume-intent")==="playing";
  }catch(error){console.warn("تعذّر قراءة نية استئناف الإذاعة.",error);}
  try{
    var storedStation=JSON.parse(localStorage.getItem("tazawwadu-radio-last-station")||"null");
    if(storedStation&&typeof storedStation.src==="string"&&typeof storedStation.name==="string")savedStation=storedStation;
  }catch(error){
    status.textContent="تعذّر استعادة آخر محطة محفوظة.";
  }
  try{
    var storedFavorites=JSON.parse(localStorage.getItem("tazawwadu-radio-favorites")||"[]");
    if(Array.isArray(storedFavorites))favoriteStations=storedFavorites.filter(function(item){
      return item&&typeof item.name==="string"&&(typeof item.src==="string"||item.kind==="official");
    });
  }catch(error){}
  function updateLastStationButton(){
    if(!lastStationButton)return;
    lastStationButton.hidden=!savedStation;
    if(savedStation)lastStationButton.textContent="استعادة آخر بث: "+savedStation.name;
  }
  function saveLastStation(source,name,button){
    savedStation={
      src:source,
      name:name,
      reactive:button&&button.getAttribute("data-audio-reactive")==="true",
      transcription:button&&button.getAttribute("data-transcription-station")||""
    };
    updateLastStationButton();
    try{
      localStorage.setItem("tazawwadu-radio-last-station",JSON.stringify(savedStation));
    }catch(error){
      status.textContent="يعمل البث، لكن تعذّر حفظ آخر محطة على هذا الجهاز.";
    }
  }
  function setConnectionState(state,label){
    connectionStatus.dataset.state=state;
    connectionStatus.textContent=label;
    connectionStatus.setAttribute("aria-label","حالة الاتصال: "+label);
    miniStatus.textContent=label;
  }
  function setPersistentRadioState(state,stationName){
    try{
      localStorage.setItem("tazawwadu-radio-persistent-state",JSON.stringify({
        state:state,
        name:stationName||nowPlaying&&nowPlaying.textContent||"إذاعة",
        station:savedStation||null,
        updatedAt:Date.now()
      }));
    }catch(error){console.warn("تعذّر حفظ حالة الإذاعة.",error);}
    try{
      sessionStorage.setItem("tazawwadu-radio-resume-intent",state);
    }catch(error){console.warn("تعذّر حفظ نية استئناف الإذاعة لهذه الجلسة.",error);}
  }
  window.addEventListener("pagehide",function(){
    if(activeKind==="audio"&&activeAudio&&!activeAudio.paused){
      try{sessionStorage.setItem("tazawwadu-radio-resume-intent","playing");}
      catch(error){console.warn("تعذّر حفظ حالة البث قبل مغادرة الصفحة.",error);}
    }
  });
  function writeFavorites(){
    try{
      localStorage.setItem("tazawwadu-radio-favorites",JSON.stringify(favoriteStations));
      return true;
    }catch(error){
      status.textContent="تعذّر حفظ المفضلة على هذا الجهاز.";
      return false;
    }
  }
  function favoriteKey(station){
    return [station.kind||"audio",station.name,station.src||""].join("|");
  }
  function makeStationButton(station){
    var button=document.createElement("button");
    button.setAttribute("data-station-name",station.name);
    if(station.src)button.setAttribute("data-station-src",station.src);
    if(station.reactive)button.setAttribute("data-audio-reactive","true");
    if(station.transcription)button.setAttribute("data-transcription-station",station.transcription);
    return button;
  }
  function renderFavorites(){
    favoritesGrid.replaceChildren();
    favoritesSection.hidden=favoriteStations.length===0;
    favoritesEmpty.hidden=favoriteStations.length>0;
    favoriteStations.forEach(function(station,index){
      var card=document.createElement("article");
      card.className="radio-station-card";
      card.style.setProperty("--station-hue",String((index*41+143)%360));
      var icon=document.createElement("span");
      icon.className="radio-card-icon";
      icon.setAttribute("aria-hidden","true");
      icon.textContent=station.kind==="official"?"🕌":"📻";
      var tag=document.createElement("span");
      tag.className="radio-card-tag";
      tag.textContent=station.kind==="official"?"بث رسمي":"محطة محفوظة";
      var title=document.createElement("h3");
      title.textContent=station.name;
      var play=document.createElement("button");
      play.className="radio-card-action";
      play.type="button";
      play.textContent=station.kind==="official"?"فتح البث":"استمع الآن";
      play.addEventListener("click",function(){
        if(station.kind==="official")openSunnah();
        else playAudioStation(makeStationButton(station));
      });
      var remove=document.createElement("button");
      remove.className="radio-favorite-remove";
      remove.type="button";
      remove.textContent="إزالة";
      remove.setAttribute("aria-label","إزالة "+station.name+" من المفضلة");
      remove.addEventListener("click",function(){
        favoriteStations.splice(index,1);
        writeFavorites();
        renderFavorites();
        syncFavoriteButtons();
      });
      card.append(icon,tag,title,play,remove);
      favoritesGrid.appendChild(card);
    });
  }
  function syncFavoriteButtons(){
    document.querySelectorAll(".radio-favorite-toggle").forEach(function(button){
      var station={
        name:button.getAttribute("data-station-name")||"",
        src:button.getAttribute("data-station-src")||"",
        kind:button.id==="playSunnah"?"official":"audio"
      };
      var active=favoriteStations.some(function(item){return favoriteKey(item)===favoriteKey(station);});
      button.classList.toggle("is-favorite",active);
      button.textContent=active?"♥":"♡";
      button.setAttribute("aria-label",(active?"إزالة ":"إضافة ")+station.name+" "+(active?"من":"إلى")+" المفضلة");
      button.setAttribute("aria-pressed",String(active));
      button.title=active?"إزالة من المفضلة":"إضافة إلى المفضلة";
    });
  }
  function addFavoriteControls(root){
    root.querySelectorAll(".radio-station-card").forEach(function(card){
      if(card.querySelector(".radio-favorite-toggle"))return;
      var action=card.querySelector("[data-station-name]");
      if(!action)return;
      var favorite=document.createElement("button");
      favorite.className="radio-favorite-toggle";
      favorite.type="button";
      favorite.addEventListener("click",function(event){
        event.preventDefault();
        event.stopPropagation();
        var station={
          name:action.getAttribute("data-station-name")||card.querySelector("h3").textContent,
          src:action.getAttribute("data-station-src")||"",
          kind:action.id==="playSunnah"?"official":"audio",
          reactive:action.getAttribute("data-audio-reactive")==="true",
          transcription:action.getAttribute("data-transcription-station")||""
        };
        if(station.kind==="audio"&&!station.src){
          status.textContent="ابدأ تشغيل سورة للقارئ أولًا لإضافته إلى المفضلة.";
          return;
        }
        var index=favoriteStations.findIndex(function(item){return favoriteKey(item)===favoriteKey(station);});
        if(index>=0)favoriteStations.splice(index,1);
        else favoriteStations.push(station);
        writeFavorites();
        renderFavorites();
        syncFavoriteButtons();
      });
      card.appendChild(favorite);
    });
    syncFavoriteButtons();
  }
  updateLastStationButton();
  volume.value=String(savedVolume);
  audio.volume=savedVolume;
  if("BroadcastChannel" in window){
    var radioChannel=new BroadcastChannel("tazawwadu-radio-player");
    radioChannel.addEventListener("message",function(event){
      var message=event.data||{};
      if(message.type==="request_play"){
        if(activeAudio&&activeAudio.src)activeAudio.play().catch(function(){});
      }else if(message.type==="request_pause"){
        if(activeAudio&&!activeAudio.paused)activeAudio.pause();
      }else if(message.type==="request_stop"){
        stopAll();
      }
    });
  }

  function getReactiveAudio(){
    if(!reactiveAudio){
      reactiveAudio=new Audio();
      reactiveAudio.preload="none";
      reactiveAudio.crossOrigin="anonymous";
      reactiveAudio.volume=Number(volume.value);
      var AudioContextType=window.AudioContext||window.webkitAudioContext;
      if(AudioContextType){
        audioContext=new AudioContextType();
        analyser=audioContext.createAnalyser();
        analyser.fftSize=64;
        var source=audioContext.createMediaElementSource(reactiveAudio);
        source.connect(analyser);
        analyser.connect(audioContext.destination);
      }
      bindAudioEvents(reactiveAudio);
    }
    return reactiveAudio;
  }
  function stopWaveform(){
    if(waveformFrame)cancelAnimationFrame(waveformFrame);
    waveformFrame=0;
    panel.classList.remove("is-reactive-waveform");
  }
  function animateWaveform(){
    if(!analyser||activeAudio!==reactiveAudio||activeAudio.paused){
      stopWaveform();
      return;
    }
    var samples=new Uint8Array(analyser.frequencyBinCount);
    analyser.getByteTimeDomainData(samples);
    waveformBars.forEach(function(bar,index){
      var sample=samples[Math.floor(index*samples.length/waveformBars.length)]||128;
      var height=Math.max(5,Math.min(48,5+Math.abs(sample-128)*0.72));
      bar.style.height=height+"px";
    });
    waveformFrame=requestAnimationFrame(animateWaveform);
  }
  function startWaveform(){
    stopWaveform();
    if(!analyser||activeAudio!==reactiveAudio)return;
    panel.classList.add("is-reactive-waveform");
    animateWaveform();
  }

  function setSelectedCard(card){
    document.querySelectorAll(".radio-station-card").forEach(function(item){item.classList.toggle("is-selected",item===card);});
  }
  function stopTranscription(message){
    if(activeTranscriptionSocket){
      var socket=activeTranscriptionSocket;
      activeTranscriptionSocket=null;
      socket.close(1000,"Playback stopped");
    }
    if(message&&transcript)transcript.textContent=message;
  }
  function startTranscription(button){
    if(!transcript)return;
    stopTranscription();
    var station=button.getAttribute("data-transcription-station");
    var baseUrl=String(window.YAZEED_TRANSCRIPTION_API_URL||"").trim().replace(/\/+$/,"");
    if(!station)return;
    if(!baseUrl){
      transcript.textContent="لفتح التفريغ الحي، افتح الموقع من رابط الخادم المؤقت. تعليمات تشغيله موجودة في README.md.";
      return;
    }
    var socketUrl=baseUrl.replace(/^https:/i,"wss:").replace(/^http:/i,"ws:")+"/transcribe";
    var socket;
    try{
      socket=new WebSocket(socketUrl);
    }catch(error){
      transcript.textContent="تعذّر الاتصال بخادم التفريغ. تحقق من رابط الخادم.";
      return;
    }
    activeTranscriptionSocket=socket;
    var hasTranscript=false;
    transcript.textContent="جارٍ الاتصال بخدمة التفريغ…";
    socket.addEventListener("open",function(){
      if(activeTranscriptionSocket===socket)socket.send(JSON.stringify({station:station}));
    });
    socket.addEventListener("message",function(event){
      if(activeTranscriptionSocket!==socket)return;
      var data;
      try{data=JSON.parse(event.data);}catch(error){
        transcript.textContent="وصلت استجابة غير صالحة من خدمة التفريغ.";
        stopTranscription();
        return;
      }
      if(data.type==="error"){
        transcript.textContent=data.text||"حدث خطأ أثناء التفريغ.";
        stopTranscription();
      }else if(data.type==="transcript"&&data.text){
        var nextText=(hasTranscript?transcript.textContent+" ":"")+data.text;
        hasTranscript=true;
        transcript.textContent=nextText.slice(-1600);
      }else if(data.type==="status"&&data.text){
        transcript.textContent=data.text;
      }else if(data.type==="done"){
        stopTranscription();
      }
    });
    socket.addEventListener("error",function(){
      if(activeTranscriptionSocket===socket){
        transcript.textContent="تعذّر الاتصال بخادم التفريغ. تأكد أن جهاز الخادم متصل وأنك تستخدم الرابط المؤقت الحالي.";
        stopTranscription();
      }
    });
    socket.addEventListener("close",function(){
      if(activeTranscriptionSocket===socket){
        activeTranscriptionSocket=null;
        if(activeKind==="audio"&&!activeAudio.paused){
          transcript.textContent="انقطع الاتصال بخدمة التفريغ. أعد اختيار المحطة للمحاولة مجددًا.";
        }
      }
    });
  }
  function updatePlayback(isPlaying){
    panel.classList.toggle("is-playing",isPlaying);
    playPause.textContent=isPlaying?"إيقاف مؤقت":"تشغيل";
    playPause.setAttribute("aria-label",isPlaying?"إيقاف مؤقت":"تشغيل");
    playPause.disabled=activeKind!=="audio";
    stopButton.disabled=!activeKind;
    miniPlayer.hidden=!activeKind;
    miniStation.textContent=nowPlaying.textContent;
    miniPlayPause.textContent=isPlaying?"إيقاف مؤقت":"تشغيل";
    miniPlayPause.setAttribute("aria-label",isPlaying?"إيقاف مؤقت":"تشغيل");
    miniPlayPause.disabled=activeKind!=="audio";
    miniStop.disabled=!activeKind;
    if(isPlaying)startWaveform();
    else stopWaveform();
    setPersistentRadioState(isPlaying?"playing":(activeKind?"paused":"stopped"),nowPlaying&&nowPlaying.textContent);
  }
  function stopAll(){
    clearSleepTimer();
    stopTranscription("اختر محطة صوتية لبدء التفريغ المباشر.");
    activeStationButton=null;
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
    if(reactiveAudio){
      reactiveAudio.pause();
      reactiveAudio.removeAttribute("src");
      reactiveAudio.load();
    }
    activeAudio=audio;
    sunnahFrame.removeAttribute("src");
    sunnahPlayer.hidden=true;
    activeKind="";
    nowPlaying.textContent="اختر إذاعة للاستماع";
    status.textContent="تم إيقاف التشغيل.";
    setConnectionState("idle","غير متصل");
    setSelectedCard(null);
    updatePlayback(false);
  }
  function clearSleepTimer(message){
    if(sleepTimeout)window.clearTimeout(sleepTimeout);
    if(sleepInterval)window.clearInterval(sleepInterval);
    sleepTimeout=0;
    sleepInterval=0;
    sleepEndAt=0;
    sleepCancel.hidden=true;
    sleepStatus.textContent=message||"";
  }
  function startSleepTimer(){
    var minutes=Number(sleepDuration.value);
    if(!Number.isFinite(minutes)||minutes<=0){
      sleepStatus.textContent="اختر مدة صحيحة للمؤقت.";
      return;
    }
    clearSleepTimer();
    sleepEndAt=Date.now()+minutes*60*1000;
    sleepCancel.hidden=false;
    function updateCountdown(){
      var remaining=Math.max(0,sleepEndAt-Date.now());
      var totalSeconds=Math.ceil(remaining/1000);
      var mins=Math.floor(totalSeconds/60);
      var seconds=totalSeconds%60;
      sleepStatus.textContent="سيتوقف البث بعد "+String(mins).padStart(2,"0")+":"+String(seconds).padStart(2,"0");
    }
    updateCountdown();
    sleepInterval=window.setInterval(updateCountdown,1000);
    sleepTimeout=window.setTimeout(function(){
      clearSleepTimer();
      stopAll();
      sleepStatus.textContent="انتهى مؤقت الإيقاف.";
      status.textContent="انتهى مؤقت الإيقاف وتم إيقاف البث.";
    },minutes*60*1000);
  }
  sleepStart.addEventListener("click",startSleepTimer);
  sleepCancel.addEventListener("click",function(){clearSleepTimer("تم إلغاء مؤقت الإيقاف.");});
  miniStop.addEventListener("click",stopAll);
  renderFavorites();
  addFavoriteControls(document.getElementById("radioCuratedStations"));
  function playStation(source,name,button){
    if(!source)return;
    button=button||makeStationButton({src:source,name:name});
    var useReactiveAudio=button.getAttribute("data-audio-reactive")==="true";
    var nextAudio=useReactiveAudio?getReactiveAudio():audio;
    var otherAudio=nextAudio===audio?reactiveAudio:audio;
    if(otherAudio){
      otherAudio.pause();
      otherAudio.removeAttribute("src");
      otherAudio.load();
    }
    activeAudio=nextAudio;
    stopTranscription();
    activeStationButton=button;
    sunnahFrame.removeAttribute("src");
    sunnahPlayer.hidden=true;
    activeKind="audio";
    nowPlaying.textContent=name;
    saveLastStation(source,name,button);
    status.textContent="جارٍ الاتصال بالمحطة…";
    setConnectionState("connecting","جارٍ الاتصال");
    setSelectedCard(button.closest(".radio-station-card"));
    nextAudio.src=source;
    nextAudio.load();
    updatePlayback(false);
    var resumeContext=useReactiveAudio&&audioContext?audioContext.resume():Promise.resolve();
    Promise.resolve(resumeContext).then(function(){return nextAudio.play();}).catch(function(){
      status.textContent="تعذّر تشغيل المحطة. تحقق من اتصال الإنترنت أو جرّب محطة أخرى.";
      setConnectionState("error","تعذّر الاتصال");
      updatePlayback(false);
    });
  }
  function playAudioStation(button){
    var source=button.getAttribute("data-station-src");
    if(!source)return;
    playStation(source,button.getAttribute("data-station-name")||"إذاعة",button);
  }
  function createReciterCards(surahs){
    var reciters=Array.isArray(window.YAZEED_RECITERS)?window.YAZEED_RECITERS:[];
    if(!reciterGrid)return;
    reciters.forEach(function(reciter,index){
      var card=document.createElement("article");
      card.className="radio-station-card radio-reciter-card";
      card.style.setProperty("--station-hue",String((index*31+176)%360));
      var icon=document.createElement("span");
      icon.className="radio-card-icon";
      icon.setAttribute("aria-hidden","true");
      icon.textContent="📖";
      card.appendChild(icon);
      var tag=document.createElement("span");
      tag.className="radio-card-tag";
      tag.textContent="مصحف كامل · "+reciter.rewaya;
      card.appendChild(tag);
      var title=document.createElement("h3");
      title.textContent=reciter.name;
      card.appendChild(title);
      var select=document.createElement("select");
      select.className="radio-reciter-select";
      select.setAttribute("aria-label","اختر سورة للقارئ "+reciter.name);
      surahs.forEach(function(surah){
        var option=document.createElement("option");
        option.value=String(surah.number);
        option.textContent=surah.name;
        select.appendChild(option);
      });
      card.appendChild(select);
      var button=document.createElement("button");
      button.className="radio-card-action";
      button.type="button";
      button.textContent="تشغيل السورة";
      button.setAttribute("data-station-name",reciter.name);
      button.addEventListener("click",function(){
        var selected=select.options[select.selectedIndex];
        var surahNumber=Number(select.value);
        if(!Number.isInteger(surahNumber)||surahNumber<1||surahNumber>114){
          status.textContent="اختر سورة صحيحة أولًا.";
          return;
        }
        button.setAttribute("data-station-name",reciter.name+" — "+selected.textContent);
        button.setAttribute("data-station-src",reciter.server+"/"+String(surahNumber).padStart(3,"0")+".mp3");
        if(activeStationButton===button&&activeKind==="audio"&&!activeAudio.paused&&activeAudio.src===button.getAttribute("data-station-src")){
          activeAudio.pause();
          return;
        }
        playAudioStation(button);
      });
      card.appendChild(button);
      reciterGrid.appendChild(card);
    });
    addFavoriteControls(reciterGrid);
  }
  function updateReciterSurahOptions(surahs){
    reciterGrid.querySelectorAll(".radio-reciter-select").forEach(function(select){
      var selectedValue=select.value;
      var options=document.createDocumentFragment();
      surahs.forEach(function(surah){
        var option=document.createElement("option");
        option.value=String(surah.number);
        option.textContent=surah.name;
        options.appendChild(option);
      });
      select.replaceChildren(options);
      if(surahs.some(function(surah){return String(surah.number)===selectedValue;})){
        select.value=selectedValue;
      }
    });
  }
  function loadReciterCards(){
    var fallbackSurahs=Array.from({length:114},function(_,index){
      return {number:index+1,name:"السورة "+(index+1)};
    });
    createReciterCards(fallbackSurahs);
    fetch("https://api.alquran.cloud/v1/surah")
      .then(function(response){
        if(!response.ok)throw new Error("تعذر تحميل قائمة السور.");
        return response.json();
      })
      .then(function(payload){
        if(!payload||!Array.isArray(payload.data)||payload.data.length!==114)throw new Error("قائمة السور غير مكتملة.");
        updateReciterSurahOptions(payload.data);
        reciterStatus.textContent="";
      })
      .catch(function(){
        reciterStatus.textContent="تعذر تحميل أسماء السور؛ يمكنك اختيارها من القائمة المرقمة.";
      });
  }
  loadReciterCards();

  function openSunnah(){
    stopTranscription("التفريغ المباشر متاح حاليًا لمحطات الصوت فقط.");
    activeStationButton=null;
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
    if(reactiveAudio){
      reactiveAudio.pause();
      reactiveAudio.removeAttribute("src");
      reactiveAudio.load();
    }
    activeAudio=audio;
    activeKind="official";
    nowPlaying.textContent="قناة السنة النبوية — البث الرسمي";
    status.textContent="يُفتح مشغّل القناة الرسمي أدناه. يمكنك فتح موقع الهيئة إذا لم يظهر المشغّل.";
    setConnectionState("external","يُفتح البث الرسمي");
    setSelectedCard(document.getElementById("playSunnah").closest(".radio-station-card"));
    sunnahPlayer.hidden=false;
    sunnahFrame.src=sunnahUrl;
    updatePlayback(false);
    sunnahPlayer.scrollIntoView({behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"start"});
  }
  document.querySelectorAll("[data-station-src]").forEach(function(button){
    button.addEventListener("click",function(){
      if(button.closest(".radio-station-card").classList.contains("is-selected")&&activeKind==="audio"&&!activeAudio.paused){
        activeAudio.pause();
        return;
      }
      playAudioStation(button);
    });
  });
  if(lastStationButton)lastStationButton.addEventListener("click",function(){
    if(!savedStation)return;
    playStation(savedStation.src,savedStation.name,makeStationButton(savedStation));
  });
  document.getElementById("playSunnah").addEventListener("click",openSunnah);
  document.getElementById("closeSunnahPlayer").addEventListener("click",stopAll);
  function togglePlayback(){
    if(activeKind!=="audio")return;
    if(activeAudio.paused){
      var resumeContext=activeAudio===reactiveAudio&&audioContext?audioContext.resume():Promise.resolve();
      Promise.resolve(resumeContext).then(function(){return activeAudio.play();}).catch(function(){
        status.textContent="تعذّر استئناف البث. حاول اختيار المحطة مرة أخرى.";
        setConnectionState("error","تعذّر استئناف الاتصال");
      });
    }else activeAudio.pause();
  }
  playPause.addEventListener("click",togglePlayback);
  miniPlayPause.addEventListener("click",togglePlayback);
  stopButton.addEventListener("click",stopAll);
  volume.addEventListener("input",function(){
    audio.volume=Number(volume.value);
    if(reactiveAudio)reactiveAudio.volume=Number(volume.value);
    try{localStorage.setItem("tazawwadu-radio-volume",String(Number(volume.value)));}catch(error){}
  });
  audio.volume=Number(volume.value);
  function bindAudioEvents(player){
    player.addEventListener("waiting",function(){
      if(player!==activeAudio||activeKind!=="audio")return;
      status.textContent="تم الاتصال بالمحطة، جارٍ تحميل البث الصوتي…";
      setConnectionState("connecting","جارٍ تحميل الصوت");
    });
    player.addEventListener("stalled",function(){
      if(player!==activeAudio||activeKind!=="audio")return;
      status.textContent="الإشارة متقطعة؛ جارٍ انتظار بيانات صوتية جديدة.";
      setConnectionState("connecting","إشارة متقطعة");
    });
    player.addEventListener("playing",function(){
      if(player!==activeAudio)return;
      status.textContent="البث يعمل الآن.";
      setConnectionState("playing","متصل ويعمل");
      updatePlayback(true);
      if(activeStationButton)startTranscription(activeStationButton);
    });
    player.addEventListener("pause",function(){
      if(player!==activeAudio||activeKind!=="audio")return;
      status.textContent="تم إيقاف البث مؤقتًا.";
      setConnectionState("paused","متوقف مؤقتًا");
      updatePlayback(false);
      stopTranscription("تم إيقاف التفريغ مؤقتًا مع البث.");
    });
    player.addEventListener("error",function(){
      if(player!==activeAudio||activeKind!=="audio")return;
      status.textContent="تعذّر الاتصال بهذه المحطة. تحقق من اتصال الإنترنت أو اختر محطة أخرى.";
      setConnectionState("error","تعذّر الاتصال");
      updatePlayback(false);
    });
  }
  bindAudioEvents(audio);
  document.getElementById("radioLiveIndicator").setAttribute("title","مؤشر حالة البث");
  setConnectionState("idle","غير متصل");
  updatePlayback(false);
  if(shouldResumeStation&&savedStation&&savedStation.src){
    window.setTimeout(function(){
      playStation(savedStation.src,savedStation.name,makeStationButton(savedStation));
    },0);
  }

  var root=document.documentElement;
  var themeButton=document.getElementById("theme");
  function isDark(){
    var theme=root.getAttribute("data-theme");
    return theme?theme==="dark":window.matchMedia("(prefers-color-scheme: dark)").matches;
  }
  function paintTheme(){
    themeButton.innerHTML=isDark()
      ?'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/></svg>'
      :'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 15.5A8.5 8.5 0 0 1 8.5 3.5 8.5 8.5 0 1 0 20.5 15.5Z"/></svg>';
    themeButton.setAttribute("aria-label",isDark()?"تفعيل الوضع الفاتح":"تفعيل الوضع الداكن");
  }
  try{
    var savedTheme=localStorage.getItem("theme");
    if(savedTheme==="dark"||savedTheme==="light")root.setAttribute("data-theme",savedTheme);
  }catch(error){}
  paintTheme();
  themeButton.addEventListener("click",function(){
    root.setAttribute("data-theme",isDark()?"light":"dark");
    try{localStorage.setItem("theme",root.getAttribute("data-theme"));}catch(error){}
    paintTheme();
  });

  var nav=document.querySelector(".motion-nav");
  var navLinks=document.getElementById("primaryNavLinks");
  var menuToggle=document.getElementById("navMenuToggle");
  function setMenuExpanded(expanded,restoreFocus){
    navLinks.classList.toggle("is-expanded",expanded);
    menuToggle.setAttribute("aria-expanded",String(expanded));
    menuToggle.setAttribute("aria-label",expanded?"إغلاق قائمة التنقل":"فتح قائمة التنقل");
    if(restoreFocus)menuToggle.focus();
  }
  menuToggle.addEventListener("click",function(){setMenuExpanded(menuToggle.getAttribute("aria-expanded")!=="true");});
  document.addEventListener("pointerdown",function(event){
    if(window.innerWidth<=760&&menuToggle.getAttribute("aria-expanded")==="true"&&!nav.contains(event.target)&&!event.target.closest("#navMenuToggle,.mobile-nav-backdrop"))setMenuExpanded(false);
  });
  navLinks.addEventListener("keydown",function(event){
    if(event.key==="Escape"&&menuToggle.getAttribute("aria-expanded")==="true"){
      event.preventDefault();
      setMenuExpanded(false,true);
    }
  });
  window.addEventListener("resize",function(){if(window.innerWidth>760)setMenuExpanded(false);});
  navLinks.querySelectorAll("a").forEach(function(link){
    link.addEventListener("click",function(){if(window.innerWidth<=760)setMenuExpanded(false);});
  });
})();
