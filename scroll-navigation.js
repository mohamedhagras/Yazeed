(function(){
  var nav=document.querySelector(".motion-nav");
  var navLinks=document.getElementById("primaryNavLinks");
  var menuToggle=document.getElementById("navMenuToggle");
  if(nav&&navLinks&&menuToggle){
    var originalMenuParent=menuToggle.parentElement;
    function syncMenuPlacement(){
      if(window.innerWidth<=760){
        var mobileNav=document.querySelector(".mobile-bottom-nav");
        var target=mobileNav||document.body;
        if(menuToggle.parentElement!==target)target.appendChild(menuToggle);
      }else if(menuToggle.parentElement!==originalMenuParent){
        originalMenuParent.insertBefore(menuToggle,navLinks);
      }
    }
    syncMenuPlacement();
    window.addEventListener("resize",syncMenuPlacement);
    var backdrop=document.querySelector(".mobile-nav-backdrop");
    if(!backdrop){
      backdrop=document.createElement("button");
      backdrop.type="button";
      backdrop.className="mobile-nav-backdrop";
      backdrop.setAttribute("aria-label","إغلاق قائمة التنقل");
      backdrop.setAttribute("tabindex","-1");
      document.body.appendChild(backdrop);
    }
    var extraBackdrops=document.querySelectorAll(".mobile-nav-backdrop");
    for(var backdropIndex=1;backdropIndex<extraBackdrops.length;backdropIndex++){
      extraBackdrops[backdropIndex].remove();
    }

    function syncBackdrop(){
      var open=window.innerWidth<=760&&navLinks.classList.contains("is-expanded");
      backdrop.classList.toggle("is-open",open);
      document.body.classList.toggle("mobile-nav-open",open);
    }
    backdrop.addEventListener("click",function(){
      navLinks.classList.remove("is-expanded");
      menuToggle.setAttribute("aria-expanded","false");
      menuToggle.setAttribute("aria-label","فتح قائمة التنقل");
      syncBackdrop();
      menuToggle.focus();
    });
    menuToggle.addEventListener("click",function(){window.setTimeout(syncBackdrop,0);});
    var observer=new MutationObserver(syncBackdrop);
    observer.observe(navLinks,{attributes:true,attributeFilter:["class"]});
    window.addEventListener("resize",syncBackdrop);
    navLinks.querySelectorAll("a").forEach(function(link){
      link.addEventListener("click",function(){
        if(window.innerWidth<=760){
          navLinks.classList.remove("is-expanded");
          menuToggle.setAttribute("aria-expanded","false");
          syncBackdrop();
        }
      });
    });
    document.addEventListener("keydown",function(event){
      if(event.key==="Escape"&&window.innerWidth<=760&&navLinks.classList.contains("is-expanded")){
        navLinks.classList.remove("is-expanded");
        menuToggle.setAttribute("aria-expanded","false");
        menuToggle.setAttribute("aria-label","فتح قائمة التنقل");
        syncBackdrop();
        menuToggle.focus();
      }
    });
    syncBackdrop();
  }

  var actions=document.querySelector(".page-navigation-actions");
  if(!actions){
    actions=document.createElement("div");
    actions.className="page-navigation-actions";
    actions.setAttribute("aria-label","التنقل السريع");
    document.body.appendChild(actions);
  }

  function getButton(id,label,title,path){
    var button=document.getElementById(id);
    if(!button){
      button=document.createElement("button");
      button.className="page-scroll-button";
      button.id=id;
      button.type="button";
      button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+path+'"/></svg>';
      actions.appendChild(button);
    }
    button.setAttribute("aria-label",label);
    button.title=title;
    return button;
  }

  var downButton=getButton("scrollToBottom","انتقل إلى أسفل الصفحة","انتقل إلى أسفل الصفحة","M12 4v15M6 13l6 6 6-6");
  var upButton=getButton("scrollToTop","العودة إلى أعلى الصفحة","العودة إلى أعلى الصفحة","M12 20V5M6 11l6-6 6 6");

  function updateButtons(){
    var scrollTop=window.scrollY||document.documentElement.scrollTop;
    var scrollBottom=scrollTop+window.innerHeight;
    var pageHeight=document.documentElement.scrollHeight;
    upButton.hidden=scrollTop<=160;
    downButton.hidden=scrollBottom>=pageHeight-80;
  }
  function scrollTo(top){
    window.scrollTo({
      top:top,
      behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"
    });
  }

  downButton.addEventListener("click",function(){scrollTo(document.documentElement.scrollHeight);});
  upButton.addEventListener("click",function(){scrollTo(0);});
  window.addEventListener("scroll",updateButtons,{passive:true});
  window.addEventListener("resize",updateButtons);
  updateButtons();
})();
