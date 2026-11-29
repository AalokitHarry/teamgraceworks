(function(){
  var root = document.documentElement;
  // The reference-inspired light theme is the default.
  try{
    root.setAttribute('data-theme', localStorage.getItem('tgw-theme') === 'dark' ? 'dark' : 'light');
  }catch(e){ root.setAttribute('data-theme', 'light'); }
})();
