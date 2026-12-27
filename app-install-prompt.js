(function(){
  'use strict';
  const APK_URL='https://github.com/Surestbet/surex-bet-insider/releases/download/android-v1.0.0/app-debug.apk';
  const userAgent=navigator.userAgent||'';
  const isAndroid=/Android/i.test(userAgent);
  const isInstalled=()=>/SurexBetInsiderApp\//i.test(userAgent)||window.matchMedia('(display-mode: standalone)').matches||window.matchMedia('(display-mode: fullscreen)').matches||navigator.standalone===true||document.referrer.startsWith('android-app://');
  if(!isAndroid||isInstalled())return;
  const style=document.createElement('style');
  style.textContent=`
   #surexInstallOverlay{position:fixed;inset:0;z-index:50000;display:none;align-items:center;justify-content:center;padding:18px;background:rgba(1,7,18,.84);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}
   #surexInstallOverlay.open{display:flex}
   #surexInstallCard{width:min(100%,430px);padding:24px 20px;border:1px solid rgba(244,197,66,.65);border-radius:22px;background:radial-gradient(circle at 90% 0,rgba(244,197,66,.16),transparent 38%),linear-gradient(145deg,#142744,#071326);box-shadow:0 24px 70px #000b;color:#f5f7fb;text-align:center}
   #surexInstallCard img{display:block;width:min(100%,250px);height:105px;object-fit:contain;margin:0 auto 12px}
   #surexInstallCard h2{color:#f4c542;font-size:23px;margin:6px 0 9px}
   #surexInstallCard p{color:#c4d2e6;font-size:14px;line-height:1.55;margin:8px 0 16px}
   #surexInstallCard .surex-install-action{display:block;width:100%;padding:14px 16px;margin:9px 0;border:0;border-radius:12px;background:linear-gradient(135deg,#ffe18a,#e5aa22);color:#101827;font-weight:900;font-size:14px;text-decoration:none;cursor:pointer}
   #surexInstallCard .surex-alert-action{background:#203b5e;color:#fff;border:1px solid #547195}
   #surexInstallCard .surex-later{border:0;background:transparent;color:#aebfd6;padding:10px;font-weight:700;cursor:pointer}
   #surexInstallCard .surex-install-note{font-size:11px;color:#8fa4c2;margin:10px 0 0}
  `;
  document.head.appendChild(style);
  const overlay=document.createElement('div');
  overlay.id='surexInstallOverlay';
  overlay.innerHTML='<section id="surexInstallCard" role="dialog" aria-modal="true" aria-labelledby="surexInstallTitle"><img src="./assets/surexbet-header.webp.png" alt="SUREX BET INSIDER"><h2 id="surexInstallTitle">Get the SUREX BET INSIDER App</h2><p>Install the Android app for quicker access to daily picks and free bet codes. Keep notifications enabled so you do not miss new updates.</p><a class="surex-install-action" id="surexDownloadApp" href="'+APK_URL+'">DOWNLOAD ANDROID APP</a><button class="surex-install-action surex-alert-action" id="surexEnableFromPrompt" type="button">ENABLE DAILY PICK & FREE CODE ALERTS</button><button class="surex-later" id="surexInstallLater" type="button">Maybe later</button><p class="surex-install-note">Already installed? Open SUREX BET INSIDER from your app screen. Android may ask you to allow app installation.</p></section>';
  document.body.appendChild(overlay);
  const close=()=>{overlay.classList.remove('open');try{sessionStorage.setItem('surexInstallPromptSeen','1')}catch(e){}};
  overlay.addEventListener('click',e=>{if(e.target===overlay)close()});
  overlay.querySelector('#surexInstallLater').addEventListener('click',close);
  overlay.querySelector('#surexEnableFromPrompt').addEventListener('click',()=>{
    const button=document.getElementById('surexEnableAlerts');
    if(button){button.click();close();const alerts=document.getElementById('surexAlertsSection');if(alerts)alerts.scrollIntoView({behavior:'smooth',block:'center'});}
    else{overlay.querySelector('#surexInstallCard p').textContent='Open the Notifications section on this website and tap Enable Alerts. Then allow notifications in your browser.';}
  });
  window.addEventListener('appinstalled',close);
  let attempts=0;
  const show=()=>{
    if(isInstalled())return;
    try{if(sessionStorage.getItem('surexInstallPromptSeen')==='1')return}catch(e){}
    overlay.classList.add('open');
  };
  const waitForBody=()=>{if(document.body){setTimeout(show,1100);return}if(++attempts<30)setTimeout(waitForBody,100)};
  waitForBody();
})();
