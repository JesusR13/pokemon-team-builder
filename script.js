const API_BASE = "https://pokeapi.co/api/v2/pokemon/";
const CACHE_TTL_MS = 1000 * 60 * 60 * 24; // 24 hours

const el = {
  query: document.getElementById("query"),
  findBtn: document.getElementById("findBtn"),
  addBtn: document.getElementById("addBtn"),
  status: document.getElementById("status"),
  viewer: document.getElementById("viewer"),
  sprite: document.getElementById("sprite"),
  cry: document.getElementById("cry"),
  audioNote: document.getElementById("audioNote"),
  m1: document.getElementById("m1"),
  m2: document.getElementById("m2"),
  m3: document.getElementById("m3"),
  m4: document.getElementById("m4"),
  teamList: document.getElementById("teamList"),
};

let currentPokemon = null;
let team = []; // { id, name, spriteUrl, moves: [..] }

function normQuery(q) {
  return q.trim().toLowerCase();
}

// ---------- caching (localStorage) ----------
function cacheKey(q) {
  return `poke:${q}`;
}

function readCache(q) {
  try {
    const raw = localStorage.getItem(cacheKey(q));
    if (!raw) return null;
    const obj = JSON.parse(raw);
    if (!obj || !obj.savedAt || !obj.data) return null;
    if (Date.now() - obj.savedAt > CACHE_TTL_MS) return null;
    return obj.data;
  } catch {
    return null;
  }
}

function writeCache(q, data) {
  try {
    localStorage.setItem(cacheKey(q), JSON.stringify({ savedAt: Date.now(), data }));
  } catch {
    // ignore storage errors
  }
}

async function fetchPokemon(q) {
  const cached = readCache(q);
  if (cached) return cached;

  const res = await fetch(API_BASE + encodeURIComponent(q));
  if (!res.ok) throw new Error(`Not found: ${res.status}`);

  const data = await res.json();
  writeCache(q, data);
  return data;
}

// ---------- helpers ----------
function setStatus(msg) {
  el.status.textContent = msg;
}

function setViewerVisible(isVisible) {
  el.viewer.classList.toggle("hidden", !isVisible);
}

function clearSelectOptions(selectEl) {
  while (selectEl.firstChild) selectEl.removeChild(selectEl.firstChild);
}

function fillMoveSelect(selectEl, moves) {
  clearSelectOptions(selectEl);

  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = "(choose a move)";
  selectEl.appendChild(placeholder);

  for (const m of moves) {
    const opt = document.createElement("option");
    opt.value = m;
    opt.textContent = m; // keep names like "body-slam"
    selectEl.appendChild(opt);
  }
}

function getSpriteUrl(pokeJson) {
  return (
    pokeJson?.sprites?.other?.["official-artwork"]?.front_default ||
    pokeJson?.sprites?.front_default ||
    ""
  );
}

function getCryUrl(pokeJson) {
  return pokeJson?.cries?.latest || pokeJson?.cries?.legacy || "";
}

function loadPokemonIntoPage(pokeJson) {
  currentPokemon = pokeJson;

  // image
  const spriteUrl = getSpriteUrl(pokeJson);
  el.sprite.src = spriteUrl;
  el.sprite.alt = pokeJson.name;

  // audio
  const cryUrl = getCryUrl(pokeJson);
  el.cry.pause();
  el.cry.removeAttribute("src");
  el.cry.load();

  if (cryUrl) {
    el.cry.src = cryUrl;
    el.audioNote.textContent = "";
  } else {
    el.audioNote.textContent = "No audio available for this Pokemon.";
  }

  // moves into 4 dropdowns
  const moveNames = (pokeJson.moves || [])
    .map(m => m?.move?.name)
    .filter(Boolean);

  fillMoveSelect(el.m1, moveNames);
  fillMoveSelect(el.m2, moveNames);
  fillMoveSelect(el.m3, moveNames);
  fillMoveSelect(el.m4, moveNames);

  setViewerVisible(true);
}

function selectedMoves() {
  return [el.m1.value, el.m2.value, el.m3.value, el.m4.value].filter(Boolean);
}

// ---------- team render ----------
function renderTeam() {
  el.teamList.innerHTML = "";

  if (team.length === 0) {
    el.teamList.textContent = "No Pokemon added yet.";
    return;
  }

  for (const member of team) {
    const item = document.createElement("div");
    item.className = "teamItem";

    const img = document.createElement("img");
    img.src = member.spriteUrl;
    img.alt = member.name;

    const info = document.createElement("div");

    const title = document.createElement("div");
    title.innerHTML = `<strong>${member.name}</strong> (ID: ${member.id})`;

    const ul = document.createElement("ul");
    for (const mv of member.moves) {
      const li = document.createElement("li");
      li.textContent = mv;
      ul.appendChild(li);
    }

    info.appendChild(title);
    info.appendChild(ul);

    item.appendChild(img);
    item.appendChild(info);

    el.teamList.appendChild(item);
  }
}

// ---------- events ----------
el.findBtn.addEventListener("click", async () => {
  const q = normQuery(el.query.value);
  if (!q) {
    setStatus("Enter a Pokemon name or ID.");
    setViewerVisible(false);
    return;
  }

  setStatus("Loading...");
  setViewerVisible(false);

  try {
    const data = await fetchPokemon(q);
    loadPokemonIntoPage(data);
    setStatus("");
  } catch (err) {
    console.error(err);
    setStatus("Could not load that Pokemon. Try a name like 'skarmory' or an ID 1–151.");
    setViewerVisible(false);
  }
});

el.query.addEventListener("keydown", (e) => {
  if (e.key === "Enter") el.findBtn.click();
});

el.addBtn.addEventListener("click", () => {
  if (!currentPokemon) return;

  const moves = selectedMoves();
  if (moves.length !== 4) {
    setStatus("Please pick 4 moves before adding to the team.");
    return;
  }

  if (team.length >= 6) {
    setStatus("Team is full (6).");
    return;
  }

  team.push({
    id: currentPokemon.id,
    name: currentPokemon.name,
    spriteUrl: getSpriteUrl(currentPokemon),
    moves,
  });

  renderTeam();
  setStatus("");
});

// initial state
renderTeam();
setViewerVisible(false);