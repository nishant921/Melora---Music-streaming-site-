/* =====================================================
   MELORA - simple music player
   Songs come from the free iTunes Search API (no key needed).
   Likes, recent songs and playlists are saved in localStorage.
   ===================================================== */

// ---------- 1. Get HTML elements ----------
const content = document.getElementById("content");
const searchInput = document.getElementById("searchInput");
const audio = document.getElementById("audio");
const playBtn = document.getElementById("playBtn");
const progressBar = document.getElementById("progressBar");
const volumeBar = document.getElementById("volumeBar");
const modal = document.getElementById("modal");
const modalBox = document.getElementById("modalBox");

// ---------- 2. Data (variables) ----------
// library is saved in the browser so it stays after refresh
let library = JSON.parse(localStorage.getItem("meloraLibrary")) || {
    liked: [],       // list of song objects
    recent: [],      // list of song objects
    playlists: {}    // { "Playlist name": [songs] }
};

let homeSongs = [];     // songs shown on Home (loaded once)
let shown = [];         // songs currently visible on screen
let queue = [];         // songs the player is going through
let currentIndex = -1;  // position of current song inside queue
let shuffleOn = false;

function saveLibrary() {
    localStorage.setItem("meloraLibrary", JSON.stringify(library));
}

// ---------- 3. Get songs from the API ----------
// A song object looks like: { id, title, artist, image, audio }
async function fetchSongs(term) {
    const url = "https://itunes.apple.com/search?media=music&entity=song&limit=24&term=" + encodeURIComponent(term);
    try {
        const response = await fetch(url);
        const data = await response.json();
        return data.results
            .filter(item => item.previewUrl)             // keep only playable songs
            .map(item => ({
                id: item.trackId,
                title: item.trackName,
                artist: item.artistName,
                image: item.artworkUrl100.replace("100x100", "400x400"),
                audio: item.previewUrl
            }));
    } catch (error) {
        return [];                                     // no internet / API problem
    }
}

// ---------- 4. Show things on screen ----------
function songCard(song, i) {
    const heart = isLiked(song) ? "♥" : "♡";
    const playing = (queue[currentIndex] && queue[currentIndex].id === song.id) ? "playing" : "";
    return `
    <div class="card ${playing}" onclick="playSong(${i})">
      <img src="${song.image}" alt="">
      <h4>${song.title}</h4>
      <p>${song.artist}</p>
      <div class="card-actions">
        <button class="small-btn" onclick="event.stopPropagation(); toggleLike(${i}, this)">${heart}</button>
        <button class="small-btn" onclick="event.stopPropagation(); openAddModal(${i})">＋</button>
      </div>
    </div>`;
}

function gridHTML(songs) {
    if (songs.length === 0) return `<p class="message">No songs here yet.</p>`;
    return `<div class="grid">` + songs.map((song, i) => songCard(song, i)).join("") + `</div>`;
}

// Generic page: a title + grid of songs
function showSongs(title, songs, extraHTML = "") {
    shown = songs;
    content.innerHTML = `<div class="section-title"><span>${title}</span>${extraHTML}</div>` + gridHTML(songs);
}

async function showHome() {
    content.innerHTML = `<p class="message">Loading songs...</p>`;
    if (homeSongs.length === 0) homeSongs = await fetchSongs("hindi hits");
    if (homeSongs.length === 0) {
        content.innerHTML = `<p class="message">Could not load songs. Check your internet.</p>`;
        return;
    }
    shown = homeSongs;
    const first = shown[0];
    content.innerHTML = `
    <div class="hero">
      <div>
        <span class="tag">FEATURED</span>
        <h2>Music That Moves You</h2>
        <p>Now trending: ${first.title} by ${first.artist}. Press play and enjoy.</p>
        <button class="hero-btn" onclick="playSong(0)">▶ Listen Now</button>
      </div>
      <img src="${first.image}" alt="">
    </div>
    <div class="section-title"><span>Made For You</span></div>` + gridHTML(shown);
}

function showExplore() {
    const genres = ["Bollywood", "Punjabi", "Pop", "Hip Hop", "Rock", "Lofi", "Romantic", "Party", "Classical"];
    content.innerHTML =
        `<div class="section-title"><span>Browse by genre</span></div>` +
        genres.map(g => `<button class="chip" onclick="searchGenre('${g}')">${g}</button>`).join("") +
        `<div id="results"></div>`;
    shown = [];
}

async function searchGenre(genre) {
    const box = document.getElementById("results");
    box.innerHTML = `<p class="message">Loading ${genre}...</p>`;
    shown = await fetchSongs(genre + " songs");
    box.innerHTML = `<div class="section-title"><span>${genre}</span></div>` + gridHTML(shown);
}

function showPlaylists() {
    const names = Object.keys(library.playlists);
    shown = [];
    if (names.length === 0) {
        content.innerHTML = `<div class="section-title"><span>My Playlists</span></div>
      <p class="message">No playlists yet. Click "Create Playlist" on the left.</p>`;
        return;
    }
    content.innerHTML = `<div class="section-title"><span>My Playlists</span></div><div class="grid">` +
        names.map((name, i) => `
      <div class="card" onclick="openPlaylist(${i})">
        <h4>🎶 ${name}</h4>
        <p>${library.playlists[name].length} songs</p>
      </div>`).join("") + `</div>`;
}

function openPlaylist(index) {
    const name = Object.keys(library.playlists)[index];
    const deleteBtn = `<button class="danger-btn" onclick="deletePlaylist(${index})">Delete playlist</button>`;
    showSongs("🎶 " + name, library.playlists[name], deleteBtn);
}

// ---------- 5. Sidebar navigation ----------
function switchView(view) {
    document.querySelectorAll(".nav-btn").forEach(btn => {
        btn.classList.toggle("active", btn.dataset.view === view);
    });
    if (view === "home") showHome();
    if (view === "explore") showExplore();
    if (view === "recent") showSongs("Recently Played", library.recent);
    if (view === "liked") showSongs("Liked Songs", library.liked);
    if (view === "playlists") showPlaylists();
}

document.querySelectorAll(".nav-btn").forEach(btn => {
    btn.addEventListener("click", () => switchView(btn.dataset.view));
});

// ---------- 6. Search ----------
searchInput.addEventListener("keydown", async (event) => {
    if (event.key !== "Enter") return;
    const text = searchInput.value.trim();
    if (text === "") return;
    document.querySelectorAll(".nav-btn").forEach(btn => btn.classList.remove("active"));
    content.innerHTML = `<p class="message">Searching...</p>`;
    const songs = await fetchSongs(text);
    showSongs('Results for "' + text + '"', songs);
});

// ---------- 7. Player ----------
function playSong(i) {
    queue = shown.slice();     // copy of the songs on screen
    currentIndex = i;
    loadSong();
}

function loadSong() {
    const song = queue[currentIndex];
    audio.src = song.audio;
    audio.play();
    updatePlayerUI(song);
    addToRecent(song);
}

function updatePlayerUI(song) {
    document.getElementById("barImg").src = song.image;
    document.getElementById("barTitle").textContent = song.title;
    document.getElementById("barArtist").textContent = song.artist;
    document.getElementById("panelImg").src = song.image;
    document.getElementById("panelTitle").textContent = song.title;
    document.getElementById("panelArtist").textContent = song.artist;
    document.getElementById("barLike").textContent = isLiked(song) ? "♥" : "♡";

    // "Up Next" = the next 3 songs in the queue
    const upNext = queue.slice(currentIndex + 1, currentIndex + 4);
    document.getElementById("upNext").innerHTML = upNext.map((s, n) => `
    <div class="next-item" onclick="playFromQueue(${currentIndex + 1 + n})">
      <img src="${s.image}" alt="">
      <div><b>${s.title}</b><p>${s.artist}</p></div>
    </div>`).join("");
}

function playFromQueue(index) {
    currentIndex = index;
    loadSong();
}

function togglePlay() {
    if (!audio.src) return;
    if (audio.paused) audio.play(); else audio.pause();
}

function nextSong() {
    if (queue.length === 0) return;
    if (shuffleOn) currentIndex = Math.floor(Math.random() * queue.length);
    else currentIndex = (currentIndex + 1) % queue.length;
    loadSong();
}

function prevSong() {
    if (queue.length === 0) return;
    currentIndex = (currentIndex - 1 + queue.length) % queue.length;
    loadSong();
}

playBtn.addEventListener("click", togglePlay);
document.getElementById("nextBtn").addEventListener("click", nextSong);
document.getElementById("prevBtn").addEventListener("click", prevSong);

document.getElementById("shuffleBtn").addEventListener("click", (e) => {
    shuffleOn = !shuffleOn;
    e.currentTarget.classList.toggle("on", shuffleOn);
});

document.getElementById("repeatBtn").addEventListener("click", (e) => {
    audio.loop = !audio.loop;          // repeat the same song
    e.currentTarget.classList.toggle("on", audio.loop);
});

// audio events
audio.addEventListener("play", () => playBtn.textContent = "⏸");
audio.addEventListener("pause", () => playBtn.textContent = "▶");
audio.addEventListener("ended", nextSong);
audio.addEventListener("error", () => { if (audio.src) nextSong(); });

audio.addEventListener("timeupdate", () => {
    if (!audio.duration) return;
    progressBar.value = (audio.currentTime / audio.duration) * 100;
    document.getElementById("currentTime").textContent = formatTime(audio.currentTime);
    document.getElementById("totalTime").textContent = formatTime(audio.duration);
});

progressBar.addEventListener("input", () => {
    audio.currentTime = (progressBar.value / 100) * audio.duration;
});

volumeBar.addEventListener("input", () => { audio.volume = volumeBar.value; });
audio.volume = 0.8;

function formatTime(seconds) {
    const min = Math.floor(seconds / 60);
    const sec = Math.floor(seconds % 60);
    return min + ":" + (sec < 10 ? "0" : "") + sec;
}

// ---------- 8. Likes and recently played ----------
function isLiked(song) {
    return library.liked.some(s => s.id === song.id);
}

function toggleLike(i, button) {
    const song = shown[i];
    if (isLiked(song)) library.liked = library.liked.filter(s => s.id !== song.id);
    else library.liked.unshift(song);
    saveLibrary();
    button.textContent = isLiked(song) ? "♥" : "♡";
}

document.getElementById("barLike").addEventListener("click", (e) => {
    const song = queue[currentIndex];
    if (!song) return;
    if (isLiked(song)) library.liked = library.liked.filter(s => s.id !== song.id);
    else library.liked.unshift(song);
    saveLibrary();
    e.currentTarget.textContent = isLiked(song) ? "♥" : "♡";
});

function addToRecent(song) {
    library.recent = library.recent.filter(s => s.id !== song.id);  // remove duplicate
    library.recent.unshift(song);                                   // add to front
    library.recent = library.recent.slice(0, 20);                   // keep last 20
    saveLibrary();
}

// ---------- 9. Playlists + popup ----------
function openModal(html) {
    modalBox.innerHTML = html;
    modal.classList.remove("hidden");
}

function closeModal() {
    modal.classList.add("hidden");
}

// click on the dark background closes the popup
modal.addEventListener("click", (e) => { if (e.target === modal) closeModal(); });

document.getElementById("createPlaylistBtn").addEventListener("click", () => {
    openModal(`
    <h3>Create Playlist</h3>
    <input type="text" id="playlistName" placeholder="Playlist name">
    <button onclick="createPlaylist()">Create</button>
    <button onclick="closeModal()">Cancel</button>`);
});

function createPlaylist() {
    const name = document.getElementById("playlistName").value.trim();
    if (name === "" || library.playlists[name]) return;   // empty or already exists
    library.playlists[name] = [];
    saveLibrary();
    closeModal();
    switchView("playlists");
}

function openAddModal(i) {
    const names = Object.keys(library.playlists);
    if (names.length === 0) {
        openModal(`<h3>No playlists yet</h3><p>Create one from the sidebar first.</p><button onclick="closeModal()">OK</button>`);
        return;
    }
    openModal(`<h3>Add to playlist</h3>` +
        names.map((name, n) => `<button onclick="addToPlaylist(${i}, ${n})">${name}</button>`).join("") +
        `<button onclick="closeModal()">Cancel</button>`);
}

function addToPlaylist(songIndex, playlistIndex) {
    const song = shown[songIndex];
    const name = Object.keys(library.playlists)[playlistIndex];
    const list = library.playlists[name];
    if (!list.some(s => s.id === song.id)) list.push(song);
    saveLibrary();
    closeModal();
}

function deletePlaylist(index) {
    const name = Object.keys(library.playlists)[index];
    delete library.playlists[name];
    saveLibrary();
    switchView("playlists");
}

// ---------- 10. Start the app ----------
const hour = new Date().getHours();
const greet = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
document.getElementById("greeting").textContent = greet + ", Music Lover!";

showHome();
