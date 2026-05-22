/**
 * ==========================================================================
 * TASKFLOW RPG - CORE LOGIC SCRIPT
 * Berisi Manajemen State, Sistem Impor/Ekspor JSON, Validasi Anti-Spam,
 * Sistem Streak Kebiasaan, Logika RPG, Analitik Visual Chart, dan Web Audio API.
 * ==========================================================================
 */

// --- 1. SELEKTOR ELEMEN DOM (PENGHUBUNG HTML KE JAVASCRIPT) ---
const authScreen = document.getElementById("authScreen");
const mainDashboard = document.getElementById("mainDashboard");
const usernameInput = document.getElementById("usernameInput");
const avatarSelect = document.getElementById("avatarSelect");
const startJourneyBtn = document.getElementById("startJourneyBtn");

const taskInput = document.getElementById("taskInput");
const categoryInput = document.getElementById("categoryInput");
const routineInput = document.getElementById("routineInput");
const addTaskBtn = document.getElementById("addTask");
const taskList = document.getElementById("taskList");
const dateInput = document.getElementById("dateInput");
const searchInput = document.getElementById("searchInput");

// Selektor Status Hero RPG 
const heroAvatar = document.getElementById("heroAvatar");
const heroName = document.getElementById("heroName");
const heroLevel = document.getElementById("heroLevel");
const heroScore = document.getElementById("heroScore");
const hpText = document.getElementById("hpText");
const hpFill = document.getElementById("hpFill");
const expText = document.getElementById("expText");
const expFill = document.getElementById("expFill");
const leaderboardList = document.getElementById("leaderboardList");
const logoutBtn = document.getElementById("logoutBtn");

// --- 2. STATE DATA GLOBAL APLIKASI ---
let currentUser = null; // Menyimpan ID/Nama Akun Pengguna yang sedang aktif login
let allUsersData = JSON.parse(localStorage.getItem("taskflow_rpg_users")) || {}; // Database lokal aplikasi
let currentFilter = "all"; // Kondisi penyaringan quest harian ('all', 'pending', 'completed')
let productivityChart = null; // Menyimpan objek grafik dari Chart.js agar bisa dihapus-tulis ulang dengan bersih

// --- 3. EVENT LISTENERS UTAMA ---
startJourneyBtn.addEventListener("click", handleLogin);
logoutBtn.addEventListener("click", handleLogout);
addTaskBtn.addEventListener("click", addTask);
searchInput.addEventListener("input", renderTasks);

// Logika Pengendali Tema Gelap/Terang (Dark/Light Mode)
if(localStorage.getItem("darkMode") === "true") document.body.classList.add("dark");
document.getElementById("darkModeToggle").addEventListener("click", () => {
    document.body.classList.toggle("dark");
    localStorage.setItem("darkMode", document.body.classList.contains("dark"));
    if (currentUser) renderProductivityChart(); // Render ulang warna teks sumbu grafik agar serasi dengan tema baru
});


/**
 * ==========================================================================
 * BLOK SISTEM AUTENTIKASI SCREEN CONTROL
 * ==========================================================================
 */

// Menangani proses tombol login ditekan
function handleLogin() {
    const username = usernameInput.value.trim();
    if (username === "") return alert("Isi Nama Hero Terlebih Dahulu!");

    currentUser = username;

    // Inisialisasi struktur object profil baru jika user belum pernah terdaftar di database lokal
    if (!allUsersData[currentUser]) {
        allUsersData[currentUser] = {
            profile: { username: username, avatar: avatarSelect.value, score: 0 },
            stats: { level: 1, exp: 0, hp: 100 },
            tasks: []
        };
    }

    saveAllDataToStorage();
    checkAndResetRoutines(); // Otomatis memeriksa transisi hari & mengelola reset streak serta rutinitas
    checkOverdueTasks();     // Otomatis memeriksa penalti kesehatan dari tugas kuliah yang melewati deadline
    switchToDashboard();
}

// Membuka layar dashboard utama game
function switchToDashboard() {
    authScreen.classList.add("hidden");
    mainDashboard.classList.remove("hidden");
    
    const userData = allUsersData[currentUser];
    heroName.innerText = userData.profile.username;
    heroAvatar.innerText = userData.profile.avatar;

    renderRPGStats();
    renderTasks();
    renderLeaderboard();
    renderProductivityChart();
}

// Menangani proses keluar akun
function handleLogout() {
    currentUser = null;
    usernameInput.value = "";
    mainDashboard.classList.add("hidden");
    authScreen.classList.remove("hidden");
}


/**
 * ==========================================================================
 * BLOK SISTEM GAMIFIKASI & LOGIKA PROTEKSI ANTI-SPAM
 * ==========================================================================
 */

// Menghitung bobot prioritas tugas secara berkala berdasarkan sisa hari menuju tenggat waktu
function calculatePriority(dueDate) {
    if (!dueDate) return "low";

    const today = new Date();
    today.setHours(0,0,0,0);
    const targetDate = new Date(dueDate);
    targetDate.setHours(0,0,0,0);

    const diffTime = targetDate - today;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays <= 7) return "high";    // Tenggat waktu di bawah 7 hari = Sangat Mendesak (High)
    if (diffDays <= 14) return "medium"; // Tenggat waktu antara 8 - 14 hari = Sedang (Medium)
    return "low";                        // Tenggat waktu lebih lama dari 2 minggu = Santai (Low)
}

// Memeriksa tugas tertunda yang melewati deadline untuk diberikan sanksi pengurangan darah (HP) Hero
function checkOverdueTasks() {
    const userData = allUsersData[currentUser];
    if(!userData) return;

    const today = new Date();
    today.setHours(0,0,0,0);
    let totalPenalty = 0;

    userData.tasks.forEach(task => {
        if (!task.completed && task.date && !task.penaltyApplied) {
            const targetDate = new Date(task.date);
            targetDate.setHours(0,0,0,0);

            if (today > targetDate) {
                if (task.priority === "high") totalPenalty += 25;
                else if (task.priority === "medium") totalPenalty += 15;
                else totalPenalty += 5;

                task.penaltyApplied = true; // Kunci penalti agar tidak dikurangi berkali-kali untuk tugas yang sama
            }
        }
    });

    if (totalPenalty > 0) {
        userData.stats.hp -= totalPenalty;
        playSound('fail'); // Bunyi sound effect terluka/gagal
        alert(`💥 Kelalaian Terdeteksi! HP berkurang -${totalPenalty} karena ada Quest melewati tenggat waktu!`);
        
        // Logika evaluasi jika karakter gugur / mati di tempat (HP <= 0)
        if (userData.stats.hp <= 0) {
            userData.stats.level = Math.max(1, userData.stats.level - 1); // Turun 1 Level, batasan minimal Level 1
            userData.stats.hp = 100; // Reset darah utuh kembali
            userData.stats.exp = 0;   // Reset EXP hangus ke 0
            alert(`💀 Karaktermu Gugur! Level turun ke Lv.${userData.stats.level}. Perbaiki manajemen waktumu!`);
        }
        saveAllDataToStorage();
    }
}

// Menambahkan data tugas baru ke array database pengguna aktif
function addTask() {
    const text = taskInput.value.trim();
    if (text === "") return;

    const priority = calculatePriority(dateInput.value);
    const newTask = {
        text: text,
        completed: false,
        priority: priority,
        date: dateInput.value,
        category: categoryInput.value,
        isRoutine: routineInput.checked,
        streak: 0,             // INTEGRASI FITUR 4: Menyimpan rekam jejak konsistensi streak berturut-turut
        completedToday: false, // PROTEKSI DATA ANTI-SPAM: Mencegah eksploitasi spam klik checkbox grafik harian
        penaltyApplied: false
    };

    allUsersData[currentUser].tasks.push(newTask);
    saveAllDataToStorage();
    renderTasks();

    // Kembalikan form pengisian ke kondisi awal/kosong
    taskInput.value = "";
    dateInput.value = "";
    routineInput.checked = false;
}

// Menghitung dan menambahkan bonus hadiah EXP/Skor, atau pemotongan jika dibatalkan centangnya
function updateRewards(task, isChecked) {
    const stats = allUsersData[currentUser].stats;
    const profile = allUsersData[currentUser].profile;

    let baseReward = 20;
    if (task.priority === "high") baseReward = 30;
    else if (task.priority === "low") baseReward = 10;

    const multiplier = isChecked ? 1 : -1;

    stats.exp += (baseReward * multiplier);
    profile.score += (baseReward * multiplier);

    // Evaluasi mekanisme kenaikan level karakter (Level Up)
    if (stats.exp >= 100) {
        stats.level += 1;
        stats.exp -= 100;
        stats.hp = Math.min(100, stats.hp + 20); // Dapatkan bonus kesembuhan darah +20 HP saat naik tingkat
        playSound('levelUp'); // Bunyi terompet kemenangan level up
        alert(`🎉 LEVEL UP! Selamat Anda naik ke Level ${stats.level}! HP dipulihkan.`);
    }

    // Mengunci nilai bawah agar tidak pernah minus di bawah angka nol
    if (stats.exp < 0) stats.exp = 0;
    if (profile.score < 0) profile.score = 0;

    saveAllDataToStorage();
    renderRPGStats();
    renderLeaderboard();
}

// Mengatur kendali status kotak centang tugas (Dikerjakan / Dibatalkan)
function toggleTask(index) {
    const task = allUsersData[currentUser].tasks[index];
    task.completed = !task.completed;
    
    updateRewards(task, task.completed);

    if (task.completed) {
        playSound('success'); // Suara efek koin emas retro

        // INTEGRASI FITUR 4: Tambahkan angka streak berturut-turut khusus untuk jenis tugas rutinitas
        if (task.isRoutine) {
            task.streak += 1;
        }

        // SISTEM PROTEKSI ANTI-SPAM GRAFIK:
        // Grafik analitik hanya akan bertambah jika quest tersebut belum pernah dilaporkan tuntas hari ini
        if (!task.completedToday) {
            recordCompletionHistory();  // Kirim data ke akumulasi grafik
            task.completedToday = true; // Kunci status agar spam uncheck-check tidak mengacaukan grafik hari ini
            saveAllDataToStorage();
        }
        
        if (task.isRoutine) {
            alert(`🔁 Quest Rutinitas "${task.text}" Selesai! Tugas ini akan otomatis di-reset besok pagi.`);
        }
    } else {
        // Jika batal dicentang (uncheck), kurangi nilai streak-nya agar adil
        if (task.isRoutine && task.streak > 0) {
            task.streak -= 1;
        }
        saveAllDataToStorage();
        console.log(`[Anti-Spam Guard] Pembatalan selesai dideteksi. Proteksi grafik analitik tetap terkunci aman.`);
    }

    renderTasks();
}

// Menghapus data tugas dari papan daftar kerja
function deleteTask(index) {
    const userData = allUsersData[currentUser];
    const task = userData.tasks[index];

    // Konsekuensi penalti ringan (-10 EXP) jika menghapus paksa quest yang belum selesai tuntas
    if (!task.completed) {
        userData.stats.exp = Math.max(0, userData.stats.exp - 10);
        renderRPGStats();
    }

    userData.tasks.splice(index, 1);
    saveAllDataToStorage();
    renderTasks();
}


/**
 * ==========================================================================
 * BLOK OTOMATISASI HARIAN (AUTOMATION DAILY TRANSITION & STREAK EVALUATION)
 * ==========================================================================
 */
function checkAndResetRoutines() {
    const todayStr = new Date().toDateString(); // Penanda string tanggal unik hari ini (Contoh: "Fri May 22 2026")
    const lastResetDate = localStorage.getItem("last_routine_reset_date");

    // Jika sistem mendeteksi tanggal hari ini berbeda dengan log eksekusi tanggal terakhir di browser
    if (lastResetDate !== todayStr) {
        
        // Jelajahi seluruh database pengguna terdaftar
        Object.keys(allUsersData).forEach(username => {
            allUsersData[username].tasks.forEach(task => {
                
                // BERSIHKAN KUNCI SPAM: Saat hari baru berganti, buka kembali kunci kontribusi grafik harian
                task.completedToday = false; 

                if (task.isRoutine) {
                    // INTEGRASI FITUR 4: Evaluasi Patah Streak Konsistensi
                    // Jika hari sudah berganti namun tugas rutin berstatus BELUM tuntas kemarin,
                    // maka pengguna dinilai alpa/absen menjaga kebiasaan baiknya. Streak hangus kembali ke 0.
                    if (!task.completed) {
                        task.streak = 0; 
                    }
                    
                    // Kembalikan status tugas rutin menjadi belum selesai untuk menyambut hari yang baru
                    task.completed = false; 
                }
            });
        });

        saveAllDataToStorage();
        // Perbarui log penanda eksekusi harian paling mutakhir
        localStorage.setItem("last_routine_reset_date", todayStr);
        console.log(`[Automation System] Transisi hari baru berhasil diproses. Kunci anti-spam dilepas & streak dievaluasi.`);
    }
}


/**
 * ==========================================================================
 * BLOK SISTEM SINTESIS EFEK AUDIO (WEB AUDIO API RETRO SOUND GENERATOR)
 * ==========================================================================
 */
function playSound(type) {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();
    
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (type === 'success') {
        // Nada Koin Retro Naik Instan (Sukses Tugas)
        osc.type = 'sine';
        osc.frequency.setValueAtTime(587.33, ctx.currentTime); 
        osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.1); 
        gain.gain.setValueAtTime(0.1, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.15);
        osc.start(ctx.currentTime);
        osc.stop(ctx.currentTime + 0.15);
    } else if (type === 'levelUp') {
        // Nada Tangga Terompet Fanfare Kemenangan (Naik Tingkat)
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(523.25, ctx.currentTime); 
        osc.frequency.setValueAtTime(659.25, ctx.currentTime + 0.1); 
        osc.frequency.setValueAtTime(783.99, ctx.currentTime + 0.2); 
        osc.frequency.exponentialRampToValueAtTime(1046.50, ctx.currentTime + 0.3); 
        gain.gain.setValueAtTime(0.15, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.5);
        osc.start(ctx.currentTime);
        osc.stop(ctx.currentTime + 0.5);
    } else if (type === 'fail') {
        // Nada Berat Menurun Sawtooth (Terluka/Kena Sanksi Kelalaian)
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(220, ctx.currentTime); 
        osc.frequency.linearRampToValueAtTime(80, ctx.currentTime + 0.3); 
        gain.gain.setValueAtTime(0.2, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3);
        osc.start(ctx.currentTime);
        osc.stop(ctx.currentTime + 0.3);
    }
}


/**
 * ==========================================================================
 * BLOK SISTEM ANALITIK GRAFIK INDEPENDEN (CHART.JS DATA SEGREGATION)
 * ==========================================================================
 */

// Mencatat data histori penuntasan tugas harian terpisah berbasis Akun Pengguna (User Tersegregasi)
function recordCompletionHistory() {
    const todayStr = new Date().toLocaleDateString('id-ID', { weekday: 'short' }); // Contoh keluaran: "Sen", "Sel", "Rab"
    let history = JSON.parse(localStorage.getItem("quest_history")) || {};
    
    // Pastikan struktur sub-objek untuk akun user aktif sudah dibuat di penyimpanan grafik
    if (!history[currentUser]) {
        history[currentUser] = {};
    }
    
    // Akumulasikan nilai total penyelesaian tugas hari ini khusus milik user aktif saja
    history[currentUser][todayStr] = (history[currentUser][todayStr] || 0) + 1;
    localStorage.setItem("quest_history", JSON.stringify(history));
    
    renderProductivityChart(); // Refresh gambar grafik secara real-time
}

// Menggambar visualisasi tren kurva produktivitas pengguna ke canvas HTML
function renderProductivityChart() {
    const canvasElement = document.getElementById('productivityChart');
    if (!canvasElement) return;
    
    const ctx = canvasElement.getContext('2d');
    let history = JSON.parse(localStorage.getItem("quest_history")) || {};
    
    // Ambil rekam jejak eksklusif milik akun pengguna aktif saja
    let userHistory = history[currentUser] || {};
    
    const labels = [];
    const dataPoints = [];
    
    // Bentuk rentang sumbu horizontal 7 hari terakhir secara berurutan mundur
    for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const dayName = d.toLocaleDateString('id-ID', { weekday: 'short' });
        labels.push(dayName);
        dataPoints.push(userHistory[dayName] || 0); // Isikan angka capaian histori, berikan nilai 0 jika hari itu tidak ada data
    }

    // Bersihkan objek grafik lama dari memori browser agar tidak terjadi tumpang tindih visual rendering
    if (productivityChart) {
        productivityChart.destroy();
    }

    const isDark = document.body.classList.contains("dark");

    // Bangun struktur baru diagram grafik kurva Chart.js
    productivityChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: 'Quest Selesai',
                data: dataPoints,
                borderColor: '#a855f7',
                backgroundColor: 'rgba(168, 85, 247, 0.1)',
                borderWidth: 2,
                tension: 0.4, // Mengatur kehalusan lengkungan kurva (Smooth Interpolation)
                pointBackgroundColor: '#ec4899'
            }]
        },
        options: {
            responsive: true,
            plugins: { legend: { display: false } }, // Sembunyikan box keterangan teks atas demi efisiensi area sidebar
            scales: {
                x: { 
                    grid: { display: false }, 
                    ticks: { color: isDark ? '#475569' : '#cbd5e1', font: { size: 10 } } 
                },
                y: { 
                    grid: { color: isDark ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.05)' }, 
                    ticks: { stepSize: 1, color: isDark ? '#475569' : '#cbd5e1', font: { size: 10 } } 
                }
            }
        }
    });
}


/**
 * ==========================================================================
 * INTEGRASI FITUR 3: BLOK MANAGEMENT DATA BACKUP & RESTORE BERKAS JSON EXTERNAL
 * ==========================================================================
 */

// Mengekspor seluruh database dari localstorage browser menjadi berkas unduhan berekstensi file .json
function exportDataHero() {
    if(!currentUser) return;
    
    // Konversikan objek data lokal aplikasi ke dalam format teks string terstruktur
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(allUsersData));
    
    // Ciptakan elemen tautan jangkar (download anchor link) buatan di memori sistem browser
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `taskflow_rpg_backup_${currentUser}.json`);
    
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();  // Jalankan klik unduh otomatis
    downloadAnchor.remove(); // Musnahkan kembali elemen jangkar buatan setelah proses selesai
}

// Memicu jendela penjelajah berkas sistem operasi (File Explorer) menggunakan tombol UI buatan sendiri
function triggerImportClick() {
    document.getElementById("importFileInput").click();
}

// Membaca file ungguhan data JSON eksternal untuk dipulihkan kembali ke dalam sistem aplikasi
function importDataHero(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const importedData = JSON.parse(e.target.result);
            
            // Validasi: Pastikan berkas yang dimasukkan merupakan objek database yang sah
            if (typeof importedData === "object" && importedData !== null) {
                
                // Gabungkan struktur database impor baru ke dalam data lokal yang sudah ada (menggunakan destructuring spread operator)
                allUsersData = { ...allUsersData, ...importedData };
                localStorage.setItem("taskflow_rpg_users", JSON.stringify(allUsersData));
                
                alert("📂 Pemulihan Berhasil! Seluruh data karakter, level, skor, dan quest sukses dikembalikan.");
                
                // Jika akun pengguna yang dipulihkan sedang dalam posisi aktif login, segarkan tampilan dasbor secara real-time
                if (currentUser && allUsersData[currentUser]) {
                    switchToDashboard();
                }
            } else {
                alert("❌ Gagal Memulihkan: Format struktur file tidak dikenali/rusak!");
            }
        } catch (error) {
            alert("❌ Terjadi Kesalahan: Pastikan file yang Anda unggah benar-benar berkas berekstensi .json resmi!");
        }
    };
    reader.readAsText(file); // Instruksikan pembaca berkas untuk mulai mengurai file teks berkas JSON
}


/**
 * ==========================================================================
 * BLOK CORE USER INTERFACE RE-RENDERING COMPONENT
 * ==========================================================================
 */

// Memperbarui visualisasi angka status teks dan panjang persentase animasi bar kesehatan & level exp
function renderRPGStats() {
    const stats = allUsersData[currentUser].stats;
    const profile = allUsersData[currentUser].profile;

    heroLevel.innerText = stats.level;
    heroScore.innerText = profile.score;
    hpText.innerText = stats.hp;
    hpFill.style.width = stats.hp + "%";
    expText.innerText = stats.exp;
    expFill.style.width = stats.exp + "%";
}

// Menyuntikkan komponen kartu baris tugas secara dinamis ke area kerja utama list board
function renderTasks() {
    const uList = document.getElementById("taskList");
    uList.innerHTML = "";
    
    const userData = allUsersData[currentUser];
    if(!userData) return;

    // Mutakhirkan ulang penentuan warna prioritas sebelum teks baris dicetak ke layar browser
    userData.tasks.forEach(task => { if(task.date) task.priority = calculatePriority(task.date); });

    userData.tasks.forEach((task, index) => {
        // Filter seleksi status penyaringan atas
        if(currentFilter === "completed" && !task.completed) return;
        if(currentFilter === "pending" && task.completed) return;

        // Filter seleksi pencarian kata kunci judul quest
        const searchText = searchInput.value.toLowerCase();
        if(!task.text.toLowerCase().includes(searchText)) return;

        const li = document.createElement("li");
        li.dataset.index = index;

        // INTEGRASI FITUR 2: Menyuntikkan kelas warna kiri dinamis berdasarkan teks kategori penanda tugas
        let borderClass = "";
        if (task.category.includes("Kuliah")) borderClass = "tag-kuliah";
        else if (task.category.includes("Rumah")) borderClass = "tag-rumah";
        else if (task.category.includes("Kerja")) borderClass = "tag-kerja";
        li.className = borderClass; // Pasang kelas warna ke element pembungkus list 'li'

        // Susun struktur cetak kartu list. Sembunyikan lencana api streak jika nilai streak masih 0
        li.innerHTML = `
            <div class="task-content">
                <input type="checkbox" class="task-checkbox" ${task.completed ? "checked" : ""} onclick="toggleTask(${index})">
                <div class="task-details">
                    <span class="task-title ${task.completed ? 'completed' : ''}">
                        <span class="category-tag">${task.category || "📝 Umum"}</span>
                        ${task.text}
                        ${task.isRoutine && task.streak > 0 ? `<span class="streak-badge">🔥 ${task.streak} Hari</span>` : ''}
                    </span>
                    <div class="task-badges">
                        <span class="priority-badge priority-${task.priority}">${task.priority.toUpperCase()}</span>
                        <small class="date-badge">${task.date ? '📅 ' + task.date : "📅 Tanpa Tenggat"}</small>
                        ${task.isRoutine ? '<span class="routine-tag">🔁 DAILY ROUTINE</span>' : ''}
                    </div>
                </div>
            </div>
            <button class="delete-btn" onclick="deleteTask(${index})">✕</button>
        `;
        uList.appendChild(li);
    });
}

// Menyusun urutan ranking 5 pemain pemilik nilai skor teratas (Sistem Papan Peringkat)
function renderLeaderboard() {
    leaderboardList.innerHTML = "";
    const usersArray = Object.values(allUsersData);
    
    // Urutkan susunan array dari nilai skor paling melimpah ke yang paling sedikit (Descending)
    usersArray.sort((a, b) => b.profile.score - a.profile.score);

    usersArray.slice(0, 5).forEach(user => {
        const li = document.createElement("li");
        li.className = "leaderboard-item";
        li.innerHTML = `
            <span>${user.profile.avatar} <b>${user.profile.username}</b> (Lv.${user.stats.level})</span>
            <span class="score-tag">${user.profile.score} Pts</span>
        `;
        leaderboardList.appendChild(li);
    });
}

function saveAllDataToStorage() {
    localStorage.setItem("taskflow_rpg_users", JSON.stringify(allUsersData));
}

function filterTasks(type, buttonElement){
    currentFilter = type;
    document.querySelectorAll('.filter-btn').forEach(btn => btn.classList.remove('active'));
    buttonElement.classList.add('active');
    renderTasks();
}