let map;

function loadMap() {
    if (!navigator.geolocation) {
        alert("Geolocation not supported.");
        return;
    }

    navigator.geolocation.getCurrentPosition(async (pos) => {
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;

        map = L.map('map').setView([lat, lon], 15);
        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
            maxZoom: 19
        }).addTo(map);

        L.marker([lat, lon]).addTo(map).bindPopup("You are here!").openPopup();

        await fetchPoliceStation(lat, lon);
    });
}

async function fetchPoliceStation(lat, lon) {
    const radius = 3000;
    const query = `[out:json];
        node(around:${radius},${lat},${lon})[amenity=police];
        out;`;

    // Try alternate mirror URL here
    const url = "https://overpass-api.de/api/interpreter?data=" + encodeURIComponent(query);

    try {
        const res = await fetch(url);
        if (!res.ok) {
            throw new Error("Overpass error: " + res.status);
        }
        const rawText = await res.text();

        // Detect if response is HTML error page instead of JSON
        if (rawText.trim().startsWith('<!DOCTYPE') || rawText.trim().startsWith('<html')) {
            console.error("Overpass API HTML error response:", rawText);
            alert("⚠️ Overpass server error. Please try again later.");
            return;
        }

        const data = JSON.parse(rawText);

        if (!data.elements || data.elements.length === 0) {
            alert("No police stations found nearby.");
            return;
        }

        data.elements.forEach(station => {
            L.marker([station.lat, station.lon], {
                icon: L.icon({
                    iconUrl: "https://maps.gstatic.com/mapfiles/ms2/micons/police.png",
                    iconSize: [30, 30]
                })
            })
            .addTo(map)
            .bindPopup(station.tags.name || "Police Station");
        });
    } catch (err) {
        console.error("Overpass API failed:", err);
        alert("⚠️ Police stations temporarily unavailable. Try again.");
    }
}

loadMap();

// SOS Voice Recognition and Recording Section

function startVoice() {
    const status = document.getElementById('voiceStatus');
    status.innerText = "🎙️ Listening... say 'help me' or 'SOS'";

    const rec = new (window.SpeechRecognition || window.webkitSpeechRecognition)();
    rec.lang = "en-US";
    rec.continuous = true;

    rec.onresult = (e) => {
        let said = e.results[e.resultIndex][0].transcript.toLowerCase();
        console.log("Voice:", said);
        if (said.includes("help") || said.includes("sos")) {
            status.innerText = "🚨 SOS detected";
            rec.stop();
            triggerSOS();
        }
    };
    rec.start();
}

async function triggerSOS() {
    document.getElementById("voiceStatus").innerText = "🚨 SOS ACTIVATED";
    fetch("https://esp32cam-rouge.vercel.app/call")
      .then(() => console.log("Call successful"))
      .catch(() => console.log("Call error"));

    const siren = document.getElementById('siren');
    siren.volume = 1.0;
    siren.play();

    startRecording();
}

async function startRecording() {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

    const chunks = [];
    const mediaRecorder = new MediaRecorder(stream);
    mediaRecorder.ondataavailable = e => chunks.push(e.data);
    mediaRecorder.onstop = async () => {
        const blob = new Blob(chunks, { type: "audio/mp3" });
        downloadBlobAsMp3(blob);

        let formData = new FormData();
        formData.append("file", blob);
        formData.append("upload_preset", "esp32_upload");
        formData.append("public_id", "sos_audio_" + Date.now() + ".mp3");

        const uploadUrl = "https://api.cloudinary.com/v1_1/dhfa9zkss/raw/upload";
        const res = await fetch(uploadUrl, { method: "POST", body: formData });
        const data = await res.json();
        console.log("✅ Uploaded audio:", data.secure_url);
    };
    mediaRecorder.start();
    console.log("✅ Recording started");
    setTimeout(() => {
        mediaRecorder.stop();
        console.log("Recording stopped");
    }, 10000);
}

function downloadBlobAsMp3(blob) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.style.display = 'none';
    a.href = url;
    a.download = "recording_" + Date.now() + ".mp3";

    document.body.appendChild(a);
    a.click();

    URL.revokeObjectURL(url);
    a.remove();
}

async function sendMessage() {
    let input = document.getElementById('chatInput');
    let log = document.getElementById('chatLog');
    let userMsg = input.value.trim();

    if (!userMsg) return;

    log.innerHTML += `<div class='msg user'>${userMsg}</div>`;
    input.value = "";

    const response = await fetch("https://grokapiproject-4753an3wu-satvik204s-projects.vercel.app/api/server", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: userMsg })
    });

    const data = await response.json();
    console.log(data);
    
    let bot = data.reply || "Error";

    log.innerHTML += `<div class='msg bot'>${bot}</div>`;
    log.scrollTop = log.scrollHeight;
}


function locationChange() {
    location.replace( 'https://satvik204.github.io/gallery')
}