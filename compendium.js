(() => {
  const records = window.canonArchive;
  const get = id => document.getElementById(id);
  const fields = ['kind', 'game', 'pack', 'tags'];
  const query = get('query');
  const size = 24;
  const scope = get('scope');
  const modes = {
    characters: r => r.character,
    rigged: r => r.character && r.rig === 'Skeletal',
    playable: r => r.character && r.playable,
    vertex: r => r.character && r.playable && r.rig === 'Vertex',
    xbox: r => r.tags.includes('Xbox'),
    portraits: r => !!r.portrait,
    research: () => true
  };
  const strings = records.map(row => Object.values(row).join(' ').toLowerCase());
  const params = new URLSearchParams(location.search);
  let shot = params.get('shot') === 'body' ? 'body' : 'face';
  let page = Math.max(0, parseInt(params.get('page'), 10) - 1 || 0);
  scope.value = Object.hasOwn(modes,params.get('scope')) ? params.get('scope') :
    params.has('group') || params.get('kind') === 'Script' ? 'research' : 'characters';
  let group = params.get('group') || '';
  const dialog = get('zoom');
  const key = r => r.image.split('/').pop();
  const byId = new Map(records.filter(r => r.image && r.kind !== 'Script').map(r => [key(r), r]));
  const pair = [...new Set((params.get('pair') || '').split(','))].filter(id => byId.has(id)).slice(0,2);
  function comparePanel() {
    const panel = get('compare');
    panel.hidden = pair.length === 0;
    panel.replaceChildren();
    if (!pair.length) return;
    const title = element('h2', pair.length === 1 ? 'Choose a second model below' : 'Compare models');
    const tools = element('div', '');
    tools.className = 'paths';
    for (const view of ['face', 'body']) {
      const button = element('button', view === 'body' ? 'Body' : 'Face');
      button.setAttribute('aria-pressed', String(view === shot));
      button.onclick = () => { shot = view; draw(); };
      tools.append(button);
    }
    const clearPair = element('button','Clear comparison');
    clearPair.onclick = () => { pair.length = 0; draw(); };
    tools.append(clearPair);
    const link = element('a', 'Comparison link ↗');
    link.href = '?pair=' + pair.join(',') + '&shot=' + shot;
    tools.append(link);
    const grid = element('div','');
    grid.className = 'pair-grid';
    const selected = pair.map(id => byId.get(id));
    if (selected.length === 2) {
      const delta = selected[1].triangles - selected[0].triangles;
      tools.append(element('strong',delta ? (delta>0?'+':'') + delta.toLocaleString() + ' triangles (B − A)' : 'Equal triangle counts'));
    }
    panel.append(title,tools,grid);
    selected.forEach((r,i) => {
      const box = element('div','');
      const img = new Image();
      img.alt = r.name;
      img.src = r.image+'-'+shot+'.webp';
      const remove = element('button', 'Remove '+(i?'B':'A'));
      remove.onclick = () => { pair.splice(i,1); draw(); };
      box.append(element('h3',(i?'B · ':'A · ')+r.name),element('small',r.build+' · '+r.pack),img,
        element('strong',r.triangles.toLocaleString()+' triangles'),element('p',r.note),remove);
      grid.append(box);
      inspectRender(img,key(r),shot);
    });
  }
  get('close').onclick = () => dialog.close();
  function element(tag, text) {
    const el = document.createElement(tag);
    el.textContent = text;
    return el;
  }
  function card(row) {
    const item = document.createElement('article');
    const showIcon = row.portrait && (!row.image || scope.value === 'portraits');
    if (showIcon) {
      const figure = element('figure', '');
      figure.className = 'cn-original';
      const link = element('a', '');
      link.href = row.portrait;
      const img = new Image(64, 64);
      img.src = row.portrait;
      img.alt = row.name + ' original portrait';
      link.append(img);
      figure.append(link, element('figcaption', 'Original portrait · 64 × 64'));
      item.append(figure);
    } else if (row.image) {
      const btn = element('button', '');
      btn.className = 'portrait';
      const img = new Image();
      img.loading = 'lazy';
      img.src = row.image + '-' + shot + '.webp';
      framePortrait(img,key(row),shot);
      img.alt = row.name + ' · ' + shot;
      btn.append(img);
      btn.onclick = () => {
        dialog.querySelector('img').src = img.src;
        dialog.querySelector('img').alt = img.alt;
        dialog.querySelector('p').textContent = row.name + ' · ' + row.build;
        inspectRender(dialog.querySelector('img'), key(row), shot);
        dialog.showModal();
      };
      item.append(btn);
      if (row.sourceRender) {
        const toggle = element('button', 'Show original material');
        let original = false;
        toggle.onclick = () => {
          original = !original;
          img.src = (original ? row.sourceRender : row.image) + '-' + shot + '.webp';
          toggle.textContent = original ? 'Show inspection view' : 'Show original material';
        };
        item.append(toggle);
      }
    }
    const info = document.createElement('div');
    info.className = 'card-info';
    const meta = element('div', '');
    meta.className = 'card-meta';
    meta.append(element('span', row.kind), element('span', row.game));
    const heading = element('h2', row.name);
    const source = element('p', row.build);
    source.className = 'card-source';
    info.append(meta, heading, source);
    const facts = element('dl', '');
    const fact = (label, value) => facts.append(element('dt',label),element('dd',value));
    fact('Pack',row.pack);
    if (!showIcon && (row.pcTriangles || row.ps2Triangles)) {
      if (row.pcTriangles) fact('PC triangles',row.pcTriangles.toLocaleString());
      if (row.ps2Triangles) fact('PS2 triangles',row.ps2Triangles.toLocaleString());
    } else if (!showIcon && row.triangles) fact('Triangles',row.triangles.toLocaleString());
    if (!showIcon && row.rig !== 'Unverified') fact(row.kind === 'Canon' ? 'Original animation' : 'Animation',row.anim || row.rig);
    info.append(facts);
    const details = element('details','');
    details.append(element('summary','Source details'));
    if (row.note) details.append(element('p',row.note));
    if (row.weighted) details.append(element('p',row.weighted+' weighted joints'));
    if (row.playable) details.append(element('p','Playable in source'));
    if (row.distinctFaces && row.distinctFaces < row.triangles)
      details.append(element('p',row.distinctFaces.toLocaleString()+' distinct face positions'));
    if (row.tags.length) details.append(element('p',row.tags.join(' · ')));
    if (details.childElementCount > 1) info.append(details);
    const actions = element('div','');
    actions.className = 'card-actions';
    if (!showIcon && row.image && row.kind !== 'Script') {
      const choose = element('button', pair.includes(key(row)) ? 'Selected' : pair.length === 2 ? 'Replace B' : 'Compare +');
      choose.disabled = pair.includes(key(row));
      choose.onclick = () => {
        pair.splice(1,1); pair.push(key(row)); draw();
        get('compare').scrollIntoView();
      };
      actions.append(choose);
    }
    if (!showIcon && window.orbitIds.includes(key(row))) actions.append(element('small','360° orbit'));
    if (row.url) {
      const link = element('a', 'Canon entry ↗');
      link.href = row.url;
      actions.append(link);
    }
    if (row.related && !group) {
      const compare = element('button', 'Compare variants');
      compare.onclick = () => { clear(); scope.value = 'research'; group = row.related; draw(); scroll(); };
      actions.append(compare);
    }
    if (actions.children.length) info.append(actions);
    item.append(info);
    return item;
  }
  function scroll() { get('results').scrollIntoView(); }
  function draw() {
    comparePanel();
    const words = query.value.toLowerCase().trim().split(/\s+/);
    const ids = new Set(group.split(',').map(n => 'assets/img/archive/' + (/^\d+$/.test(n) ? 'lib-' + n.padStart(4, '0') : n)));
    get('scopeNote').textContent = scope.value === 'xbox' ? 'Unreal Championship, UC2 and UT3 · Xbox build comparisons include modular parts and effects. Select Compare variants to see related builds.' :
      scope.value === 'portraits' ? 'Original UT99 portraits and UC2 Xbox icons. Maime and SuperFly have no verified standalone model. Select a portrait to open the original.' :
      scope.value === 'research' ? 'Research includes non-character assets and unconfirmed leads.' :
      scope.value === 'vertex' ? 'Vertex animation · verified player classes from Unreal Gold and UT99.' :
      scope.value === 'playable' ? 'Playable in the original game or an official bonus or console release.' :
      scope.value === 'rigged' ? 'Skeletal characters only. Canon entries use the original game\'s animation, so UT99 PC and Unreal characters are not listed here.' :
      'Canon characters, skeletal models and playable vertex models. Choose All research to see props, parts and unverified finds.';
    const matches = records.filter((r,i) => modes[scope.value](r) && (!group || ids.has(r.sourceRender || r.image)) &&
      words.every(w => strings[i].includes(w)) &&
      fields.every(k => !get(k).value || (k === 'tags' ? r.tags.includes(get(k).value) : r[k] === get(k).value)));
    const pages = Math.max(1, Math.ceil(matches.length / size));
    page = Math.min(page, pages - 1);
    get('cards').replaceChildren(...matches.slice(page*size, page*size+size).map(card));
    get('count').textContent = (group ? 'Comparison · ' : '') + matches.length.toLocaleString() + ' records' + (!matches.length ? ' · Try All research or reset filters.' : '');
    get('page').textContent = (page+1) + ' / ' + pages;
    get('prev').disabled = !page;
    get('next').disabled = page+1 >= pages;
    for (const v of ['face','body']) get(v).setAttribute('aria-pressed', String(shot === v));
    const url = new URL(location.href);
    url.search = '';
    for (const k of ['query', ...fields]) if (get(k).value) url.searchParams.set(k, get(k).value);
    if (scope.value !== 'characters') url.searchParams.set('scope',scope.value);
    if (pair.length) url.searchParams.set('pair',pair.join(','));
    if (page) url.searchParams.set('page', page+1);
    if (group) url.searchParams.set('group', group);
    if (shot !== 'face') url.searchParams.set('shot', shot);
    history.replaceState(null, '', url);
  }
  function clear() {
    for (const k of ['query', ...fields]) get(k).value = '';
    scope.value = 'characters'; group = ''; page = 0;
  }
  query.value = params.get('query') || '';
  for (const k of fields) {
    const values = [...new Set(records.flatMap(r => r[k]))].sort();
    for (const value of values) get(k).add(new Option(value,value));
    if (values.includes(params.get(k))) get(k).value = params.get(k);
  }
  for (const k of ['query', 'scope', ...fields]) get(k).oninput = () => {
    if (k === 'kind' && !['','Canon','Model'].includes(get(k).value)) scope.value = 'research';
    if (k === 'tags' && ['Build variation','Xbox'].includes(get(k).value)) scope.value = 'xbox';
    if (k === 'tags' && ['Alpha-only difference','Inspection view','Development notes'].includes(get(k).value)) scope.value = 'research';
    if (k === 'pack' && ['Deferred','Recovered','Project roster','Stock reuse','In pack files','Portrait only','Not applicable'].includes(get(k).value)) scope.value = 'research';
    page = 0; group = ''; draw();
  };
  get('reset').onclick = () => { clear(); draw(); };
  for (const btn of document.querySelectorAll('[data-find]')) btn.onclick = () => {
    clear(); scope.value = 'research'; query.value = btn.dataset.find; get('kind').value = btn.dataset.kind || ''; draw(); scroll();
  };
  for (const v of ['face','body']) get(v).onclick = () => { shot = v; draw(); };
  get('prev').onclick = () => { page--; draw(); scroll(); };
  get('next').onclick = () => { page++; draw(); scroll(); };
  draw();
  if (pair.length) get('compare').scrollIntoView();
})();
