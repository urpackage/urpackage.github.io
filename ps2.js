(() => {
  const term = document.querySelector('#term'), mode = document.querySelector('#mode');
  const maps = [...document.querySelectorAll('#matches section')];
  const url = new URL(location.href);
  term.value = url.searchParams.get('q') || '';
  mode.value = url.searchParams.get('mode') || '';
  function search() {
    const words = term.value.toLowerCase().split(/\s+/);
    let count = 0;
    for (const map of maps) {
      const title = map.querySelector('header').textContent.toLowerCase();
      let hit = false;
      for (const tr of map.querySelectorAll('tbody tr')) {
        const row = title+' '+[...tr.cells].map(c=>c.textContent).join(' ').toLowerCase();
        tr.hidden = !words.every(w=>row.includes(w));
        if (!tr.hidden) hit = true;
      }
      map.hidden = !hit || !map.id.startsWith(mode.value);
      if (!map.hidden) count++;
    }
    document.querySelector('#total').textContent = count+' of '+maps.length+' maps';
    url.search = '';
    if (term.value) url.searchParams.set('q',term.value);
    if (mode.value) url.searchParams.set('mode',mode.value);
    history.replaceState(null,'',url);
  }
  document.querySelectorAll('.paths button').forEach(btn=>btn.onclick=()=>{
    term.value=btn.id==='clear'?'':btn.textContent;
    mode.value='';
    search();
  });
  term.oninput = mode.onchange = search;
  search();
})();
