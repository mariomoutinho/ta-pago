/** Player com controles próprios: o iframe não recebe mouse, toque ou teclado. */
export function silentYoutubeDocument(url:string,origin:string,autoPlay=false){
 const id=new URL(url).pathname.split('/')[2];
 const safe=(value:unknown)=>JSON.stringify(value).replace(/</g,'\\u003c');
 return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;height:100%;background:#000;color:#fff;font:14px sans-serif}body{display:flex;flex-direction:column}#stage{flex:1;min-height:200px;position:relative}iframe{position:absolute;inset:0;width:100%;height:100%;border:0;pointer-events:none}button{min-height:44px;border:0;background:#222;color:#fff;font:inherit;cursor:pointer}button:focus-visible{outline:2px solid #fff;outline-offset:-3px}</style></head><body><div id="stage"><div id="player"></div></div><button id="toggle" disabled>Carregando vídeo…</button><script>
 var player,playing=false,button=document.getElementById('toggle');
 function silent(){if(player&&player.mute){player.mute();player.setVolume(0)}}
 function label(){button.textContent=playing?'Pausar vídeo':'Reproduzir vídeo'}
 window.onYouTubeIframeAPIReady=function(){player=new YT.Player('player',{host:'https://www.youtube-nocookie.com',videoId:${safe(id)},playerVars:{origin:${safe(origin)},controls:0,disablekb:1,fs:0,playsinline:1,rel:0,loop:${autoPlay?1:0},playlist:${safe(id)}},events:{onReady:function(e){silent();var frame=e.target.getIframe();frame.tabIndex=-1;frame.setAttribute('inert','');button.disabled=false;label();${autoPlay?'player.playVideo();':''}},onStateChange:function(e){silent();playing=e.data===1;label()},onError:function(){button.disabled=true;button.textContent='Não foi possível carregar o vídeo.'}}})};
 button.onclick=function(){silent();if(playing)player.pauseVideo();else player.playVideo()};setInterval(silent,250);
 var script=document.createElement('script');script.src='https://www.youtube.com/iframe_api';document.head.appendChild(script);
 </script></body></html>`;
}
