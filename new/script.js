// === ASSETS (Replace with your own PNGs) ===
const AVATAR_LISTEN = "listen.png";  // Calm
const AVATAR_SPEAK = "talking.png";    // Talking

// === QUESTIONS ===
const questions = [
  { q: "Tell me about yourself.", keywords: ["experience", "skills", "background"] },
  { q: "Why do you want this job?", keywords: ["company", "role", "passion"] },
  { q: "What's your greatest strength?", keywords: ["strength", "skill", "ability"] },
  { q: "How do you handle pressure?", keywords: ["stress", "deadline", "calm"] },
  { q: "Where do you see yourself in 5 years?", keywords: ["future", "growth", "career"] }
];

let currentQ = 0, score = 0, answers = [], transcript = [];
let startTime, timerInterval, recognition, mediaRecorder, recordedChunks = [];
let isRecording = false, isMuted = false;
const synth = window.speechSynthesis;

// DOM
const avatar = document.getElementById('interviewerAvatar');
const statusBadge = document.getElementById('statusBadge');
const userCamera = document.getElementById('userCamera');
const pip = document.getElementById('pip');
const chatBox = document.getElementById('chatBox');
const transcriptBox = document.getElementById('transcriptBox');
const questionList = document.getElementById('questionList');
const timer = document.getElementById('timer');
const startBtn = document.getElementById('startBtn');
const cameraBtn = document.getElementById('cameraBtn');
const positionBtn = document.getElementById('positionBtn');
const shareBtn = document.getElementById('shareBtn');
const captionsBox = document.getElementById('captionsBox');
const participantNameInput = document.getElementById('participantName');
const meetingIdEl = document.getElementById('meetingId');
const copyMeetingBtn = document.getElementById('copyMeetingBtn');
const captionsToggleBtn = document.getElementById('captionsToggleBtn');
const exportTranscriptBtn = document.getElementById('exportTranscriptBtn');

// Confidence Chart
const ctx = document.getElementById('confidenceChart').getContext('2d');
const gauge = new Chart(ctx, {
  type: 'doughnut',
  data: { datasets: [{ data: [0, 100], backgroundColor: ['#a78bfa', '#1e293b'], borderWidth: 0 }] },
  options: { cutout: '80%', rotation: -135, circumference: 270, plugins: { legend: false, tooltip: false } }
});

// Timer
function updateTimer() {
  const elapsed = Math.floor((Date.now() - startTime) / 1000);
  const m = String(Math.floor(elapsed / 60)).padStart(2, '0');
  const s = String(elapsed % 60).padStart(2, '0');
  timer.textContent = `${m}:${s}`;
}

// Avatar Animation
function setSpeaking(isSpeaking) {
  const container = document.querySelector('.avatar-container');
  if (isSpeaking) {
    avatar.src = AVATAR_SPEAK;
    container.classList.add('speaking');
  } else {
    avatar.src = AVATAR_LISTEN;
    container.classList.remove('speaking');
  }
}

// Speak
function speak(text) {
  return new Promise(resolve => {
    synth.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.rate = 0.9;
    utter.pitch = 1;
    utter.onstart = () => {
      setSpeaking(true);
      statusBadge.textContent = "🎤 Speaking";
      statusBadge.className = "badge bg-warning fs-5 px-4 py-2 shadow cursor-pointer";
    };
    utter.onend = () => {
      setSpeaking(false);
      statusBadge.textContent = "👂 Listening";
      statusBadge.className = "badge bg-success fs-5 px-4 py-2 shadow cursor-pointer";
      resolve();
    };
    synth.speak(utter);
  });
}

// Add Message
function addMessage(text, sender = 'bot') {
  const bubble = `<div class="d-flex ${sender === 'user' ? 'justify-content-end' : ''} mb-3">
    <div class="p-3 rounded-3 ${sender === 'user' ? 'bg-primary' : 'bg-secondary'} text-white" style="max-width: 80%;">
      <small>${sender === 'user' ? 'You' : 'Interviewer'}</small><br>${text}
    </div></div>`;
  chatBox.innerHTML += bubble;
  chatBox.scrollTop = chatBox.scrollHeight;
}

// Transcript
function addTranscript(text, speaker) {
  transcript.push({ speaker, text, time: new Date().toLocaleTimeString() });
  transcriptBox.innerHTML += `<div class="mb-2"><strong>${speaker}:</strong> ${text}</div>`;
}

// Update Questions
function updateQuestionList() {
  questionList.innerHTML = questions.map((q, i) => `
    <li class="list-group-item bg-transparent text-white border-secondary ${i === currentQ ? 'bg-primary' : ''}">
      ${i < currentQ ? 'Done' : i === currentQ ? 'Speaking' : (i + 1)} ${q.q}
    </li>`).join('');
}
updateQuestionList();

// Make the status badge and avatar clickable as a convenience so users
// can click the "Ready" badge (or avatar) to start the interview.
if (statusBadge) {
  statusBadge.style.cursor = 'pointer';
  statusBadge.addEventListener('click', () => {
    if (startBtn && !startBtn.disabled) startBtn.click();
  });
}
if (avatar) {
  avatar.style.cursor = 'pointer';
  avatar.addEventListener('click', () => {
    if (startBtn && !startBtn.disabled) startBtn.click();
  });
}

// Copy meeting ID
if (copyMeetingBtn) copyMeetingBtn.addEventListener('click', async () => {
  const id = meetingIdEl ? meetingIdEl.textContent : '';
  try {
    if (!id) throw new Error('No meeting id');
    await navigator.clipboard.writeText(id.trim());
    const old = statusBadge.textContent;
    statusBadge.textContent = 'Copied ID';
    setTimeout(() => statusBadge.textContent = old, 1500);
  } catch (e) {
    // fallback
    prompt('Copy meeting ID', id || '');
  }
});

// Captions toggle
if (captionsToggleBtn) captionsToggleBtn.addEventListener('click', () => {
  if (!captionsBox) return;
  const hidden = captionsBox.style.display === 'none' || getComputedStyle(captionsBox).display === 'none';
  captionsBox.style.display = hidden ? '' : 'none';
  const ico = captionsToggleBtn.querySelector('i');
  if (ico) ico.className = hidden ? 'fas fa-closed-captioning' : 'fas fa-eye-slash';
});

// Export transcript as TXT
if (exportTranscriptBtn) exportTranscriptBtn.addEventListener('click', () => {
  if (!transcript || transcript.length === 0) return alert('No transcript to export');
  const lines = transcript.map(t => `[${t.time}] ${t.speaker}: ${t.text}`);
  const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const name = (participantNameInput && participantNameInput.value) ? participantNameInput.value : 'participant';
  a.download = `${name.replace(/\s+/g,'_')}_transcript.txt`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
});

// Speech Recognition
function startListening() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    alert("Speech not supported. Using text input.");
    return;
  }

  recognition = new SpeechRecognition();
  recognition.lang = 'en-US';
  recognition.interimResults = true;
  recognition.continuous = false;

  recognition.onresult = e => {
    // Build final transcript text from the first (most confident) result
    let finalText = '';
    for (let i = 0; i < e.results.length; i++) {
      finalText += e.results[i][0].transcript;
    }
    // If the result is final, treat it as an answer; otherwise show interim in captions
    const last = e.results[e.results.length - 1];
    if (last.isFinal) {
      const text = finalText.trim();
      addMessage(text, 'user');
      addTranscript(text, 'You');
      if (captionsBox) captionsBox.textContent = '';
      analyzeAnswer(text);
    } else {
      // interim result
      if (captionsBox) captionsBox.textContent = finalText;
    }
  };

  recognition.onerror = () => {
    // On error, attempt to continue to the next question if any remain,
    // otherwise finish the interview.
    setTimeout(() => {
      if (currentQ < questions.length) askNext(); else endInterview();
    }, 2000);
  };

  recognition.onend = () => {
    // When recognition ends, either ask the next question or finish the
    // interview if we've completed all questions.
    setTimeout(() => {
      if (currentQ < questions.length) askNext(); else endInterview();
    }, 1000);
  };

  recognition.start();
  statusBadge.textContent = "Listening...";
  statusBadge.className = "status-badge glass bg-info";
}

// Analyze Answer
function analyzeAnswer(answer) {
  const keywords = questions[currentQ].keywords;
  const matches = keywords.filter(k => answer.toLowerCase().includes(k)).length;
  const confidence = Math.round((matches / keywords.length) * 100);
  score += confidence;
  answers.push({ q: questions[currentQ].q, a: answer, score: confidence });

  gauge.data.datasets[0].data = [confidence, 100 - confidence];
  gauge.update();

  currentQ++;
  updateQuestionList();
}

// Ask Next
async function askNext() {
  if (currentQ >= questions.length) {
    endInterview();
    return;
  }
  await new Promise(r => setTimeout(r, 1500));
  const q = questions[currentQ].q;
  addMessage(q, 'bot');
  addTranscript(q, 'Interviewer');
  await speak(q);
  startListening();
}

// Start Interview
document.getElementById('startBtn').onclick = async () => {
  currentQ = 0; score = 0; answers = []; transcript = [];
  chatBox.innerHTML = ''; transcriptBox.innerHTML = '';
  document.getElementById('startBtn').disabled = true;
  document.getElementById('stopBtn').disabled = false;

  startTime = Date.now();
  timerInterval = setInterval(updateTimer, 1000);
  gauge.data.datasets[0].data = [0, 100]; gauge.update();
  updateQuestionList();

  addMessage("Welcome! I'm your AI interviewer. Let's begin.");
  await speak("Welcome! I'm your AI interviewer. Let's begin.");
  await askNext();
};

// Stop
document.getElementById('stopBtn').onclick = () => {
  recognition?.stop();
  synth.cancel();
  clearInterval(timerInterval);
  document.getElementById('startBtn').disabled = false;
  document.getElementById('stopBtn').disabled = true;
  if (isRecording) toggleRecording();
  // Also stop camera/mic tracks when ending call
  stopMediaTracks();
  endInterview();
};

// Stop all media tracks (camera and mic)
function stopMediaTracks() {
  try {
    const s = userCamera.srcObject;
    if (s && typeof s.getTracks === 'function') {
      s.getTracks().forEach(t => t.stop());
    }
    userCamera.srcObject = null;
  } catch (e) { console.warn('stopMediaTracks failed', e); }
}

// Camera toggle (video on/off) - Enhanced with visual feedback
let isCameraOn = true;
if (cameraBtn) cameraBtn.addEventListener('click', () => {
  try {
    const s = userCamera.srcObject;
    if (!s) {
      alert('No camera stream. Please allow camera access first.');
      return;
    }

    const videoTrack = s.getVideoTracks()[0];
    if (!videoTrack) {
      alert('No video track found.');
      return;
    }

    // Toggle video track
    videoTrack.enabled = !videoTrack.enabled;
    isCameraOn = videoTrack.enabled;

    // Update button icon
    const icon = cameraBtn.querySelector('i');
    if (icon) icon.className = isCameraOn ? 'fas fa-video' : 'fas fa-video-slash';

    // Update button style
    if (!isCameraOn) {
      cameraBtn.classList.remove('btn-outline-light');
      cameraBtn.classList.add('btn-danger');
      cameraBtn.style.background = '#dc3545';
      cameraBtn.style.borderColor = '#dc3545';

      // Add camera-off class to pip
      pip.classList.add('camera-off');

      // Show "Camera Off" overlay on PiP
      const pipOverlay = document.createElement('div');
      pipOverlay.id = 'cameraOffOverlay';
      pipOverlay.className = 'position-absolute top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center';
      pipOverlay.style.background = '#000';
      pipOverlay.style.zIndex = '10';
      pipOverlay.innerHTML = `
        <div class="text-center text-white">
          <i class="fas fa-video-slash fa-3x mb-2 text-danger"></i>
          <div class="small">Camera Off</div>
        </div>
      `;
      pip.appendChild(pipOverlay);
    } else {
      cameraBtn.classList.add('btn-outline-light');
      cameraBtn.classList.remove('btn-danger');
      cameraBtn.style.background = '';
      cameraBtn.style.borderColor = '';

      // Remove camera-off class from pip
      pip.classList.remove('camera-off');

      // Remove overlay
      const overlay = document.getElementById('cameraOffOverlay');
      if (overlay) overlay.remove();
    }

    // Update label
    const label = cameraBtn.parentElement.querySelector('div');
    if (label) label.textContent = isCameraOn ? 'Video' : 'Turn On';

    // Add notification
    addMessage(isCameraOn ? '📹 Camera turned on' : '📹 Camera turned off', 'user');

    // Show status in badge temporarily
    const oldText = statusBadge.textContent;
    const oldClass = statusBadge.className;
    statusBadge.textContent = isCameraOn ? '📹 Camera On' : '📹 Camera Off';
    statusBadge.className = isCameraOn ? 'badge bg-success fs-5 px-4 py-2 shadow cursor-pointer' : 'badge bg-danger fs-5 px-4 py-2 shadow cursor-pointer';

    setTimeout(() => {
      if (statusBadge.textContent.includes('Camera')) {
        statusBadge.textContent = oldText;
        statusBadge.className = oldClass;
      }
    }, 2000);

    // Update participants list
    updateParticipantsList();

  } catch (e) {
    console.error('Camera toggle error:', e);
    alert('Failed to toggle camera. Error: ' + e.message);
  }
});

// Move pip position (toggle between bottom-right and bottom-left)
if (positionBtn) positionBtn.addEventListener('click', () => {
  if (!pip) return;
  if (pip.style.right === '20px' || pip.style.right === '') {
    pip.style.right = '';
    pip.style.left = '20px';
  } else {
    pip.style.left = '';
    pip.style.right = '20px';
  }
});

// Screen sharing
let isSharing = false;
let cameraStreamBeforeShare = null;
const screenShareBtn = document.getElementById('screenShareBtn');
if (screenShareBtn) screenShareBtn.addEventListener('click', async () => {
  if (!isSharing) {
    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
      // remember current camera stream so we can restore
      cameraStreamBeforeShare = userCamera.srcObject;
      userCamera.srcObject = displayStream;
      isSharing = true;
      screenShareBtn.classList.add('btn-warning');
      screenShareBtn.classList.remove('btn-outline-warning');
      screenShareBtn.querySelector('i').className = 'fas fa-stop-circle';
      // stop sharing when display track ends
      const tracks = displayStream.getVideoTracks();
      if (tracks[0]) tracks[0].addEventListener('ended', () => {
        // restore
        try { userCamera.srcObject = cameraStreamBeforeShare; } catch (e) { console.warn(e); }
        isSharing = false;
        screenShareBtn.classList.remove('btn-warning');
        screenShareBtn.classList.add('btn-outline-warning');
        screenShareBtn.querySelector('i').className = 'fas fa-desktop';
      });
    } catch (e) {
      console.warn('Screen share failed', e);
      alert('Screen share failed or cancelled');
    }
  } else {
    // stop sharing manually
    stopMediaTracks();
    userCamera.srcObject = cameraStreamBeforeShare;
    isSharing = false;
    screenShareBtn.classList.remove('btn-warning');
    screenShareBtn.classList.add('btn-outline-warning');
    screenShareBtn.querySelector('i').className = 'fas fa-desktop';
  }
});

// Layout toggle (Gallery/Speaker view)
let isGalleryView = false;
const layoutToggleBtn = document.getElementById('layoutToggleBtn');
if (layoutToggleBtn) layoutToggleBtn.addEventListener('click', () => {
  isGalleryView = !isGalleryView;
  const avatarContainer = document.querySelector('.avatar-container');
  const avatar = document.getElementById('interviewerAvatar');

  if (isGalleryView) {
    // Gallery view - show smaller
    layoutToggleBtn.classList.add('btn-light');
    layoutToggleBtn.classList.remove('btn-outline-light');
    if (avatar) avatar.style.width = '280px';
    if (avatar) avatar.style.height = '280px';
  } else {
    // Speaker view - show larger
    layoutToggleBtn.classList.remove('btn-light');
    layoutToggleBtn.classList.add('btn-outline-light');
    if (avatar) avatar.style.width = '380px';
    if (avatar) avatar.style.height = '380px';
  }
});

// Recording
function toggleRecording() {
  if (!mediaRecorder) return;
  if (isRecording) {
    mediaRecorder.stop();
    isRecording = false;
    document.getElementById('recordingText').style.display = 'none';
    document.getElementById('recordBtn').innerHTML = '<i class="fas fa-circle text-danger"></i>';
  } else {
    recordedChunks = [];
    mediaRecorder.start();
    isRecording = true;
    document.getElementById('recordingText').style.display = 'block';
    document.getElementById('recordBtn').innerHTML = '<i class="fas fa-stop"></i>';
  }
}
document.getElementById('recordBtn').onclick = toggleRecording;

// Mute - Enhanced with visual feedback
const muteBtn = document.getElementById('muteBtn');
if (muteBtn) muteBtn.onclick = () => {
  isMuted = !isMuted;

  // Toggle microphone track
  const stream = userCamera.srcObject;
  const track = stream && typeof stream.getAudioTracks === 'function' ? stream.getAudioTracks()[0] : null;
  if (track) track.enabled = !isMuted;

  // Update button visual
  const icon = muteBtn.querySelector('i');
  if (icon) icon.className = isMuted ? 'fas fa-microphone-slash' : 'fas fa-microphone';

  // Update button style
  if (isMuted) {
    muteBtn.classList.remove('btn-outline-light');
    muteBtn.classList.add('btn-danger');
    muteBtn.style.background = '#dc3545';
    muteBtn.style.borderColor = '#dc3545';
  } else {
    muteBtn.classList.add('btn-outline-light');
    muteBtn.classList.remove('btn-danger');
    muteBtn.style.background = '';
    muteBtn.style.borderColor = '';
  }

  // Update label
  const label = muteBtn.parentElement.querySelector('div');
  if (label) label.textContent = isMuted ? 'Unmute' : 'Mute';

  // Add notification
  addMessage(isMuted ? '🔇 Microphone muted' : '🎤 Microphone unmuted', 'user');

  // Show status in badge temporarily
  const oldText = statusBadge.textContent;
  const oldClass = statusBadge.className;
  statusBadge.textContent = isMuted ? '🔇 Muted' : '🎤 Unmuted';
  statusBadge.className = isMuted ? 'badge bg-danger fs-5 px-4 py-2 shadow cursor-pointer' : 'badge bg-success fs-5 px-4 py-2 shadow cursor-pointer';

  setTimeout(() => {
    if (statusBadge.textContent.includes('Muted') || statusBadge.textContent.includes('Unmuted')) {
      statusBadge.textContent = oldText;
      statusBadge.className = oldClass;
    }
  }, 2000);

  // Update participants list to reflect mute status
  updateParticipantsList();
};

// End & Report
function endInterview() {
  clearInterval(timerInterval);
  const avg = Math.round(score / questions.length) || 0;
  document.getElementById('reportBody').innerHTML = `
    <div class="text-center mb-4">
      <h1 class="display-4">Final Score: <strong class="text-warning">${avg}%</strong></h1>
      <p>Duration: ${timer.textContent} | Accuracy: ${avg >= 70 ? 'Excellent' : 'Needs Practice'}</p>
    </div>
    <div class="row g-3">
      ${answers.map(a => `
        <div class="col-md-6">
          <div class="card glass text-white border-0">
            <div class="card-body">
              <p class="card-text"><strong>Q:</strong> ${a.q}</p>
              <p><strong>A:</strong> ${a.a}</p>
              <span class="badge bg-${a.score >= 70 ? 'success' : 'warning'}">${a.score}% Match</span>
            </div>
          </div>
        </div>
      `).join('')}
    </div>
  `;
  new bootstrap.Modal(document.getElementById('resultModal')).show();
}

// PDF & Replay
document.getElementById('downloadPDF').onclick = () => {
  // Build a comprehensive printable report with black text and participant name
  const name = participantNameInput && participantNameInput.value ? participantNameInput.value : 'Participant';
  const avg = Math.round(score / questions.length) || 0;
  const date = new Date().toLocaleDateString();
  const time = timer.textContent;
  const meetingId = meetingIdEl ? meetingIdEl.textContent : 'N/A';

  const container = document.createElement('div');
  container.style.background = '#ffffff';
  container.style.color = '#000000';
  container.style.padding = '40px';
  container.style.fontFamily = 'Arial, sans-serif';
  container.style.width = '800px';
  container.innerHTML = `
    <div style="text-align: center; border-bottom: 3px solid #6366f1; padding-bottom: 20px; margin-bottom: 30px;">
      <h1 style="color:#6366f1; font-size: 36px; margin: 0 0 10px 0;">Smart Interview Pro</h1>
      <h2 style="color:#000; font-size: 28px; margin: 10px 0;">Interview Performance Report</h2>
    </div>

    <div style="background: #f8f9fa; padding: 20px; border-radius: 8px; margin-bottom: 30px;">
      <h3 style="color:#000; margin-top: 0; margin-bottom: 15px;"><i class="fas fa-user-circle"></i> Participant Information</h3>
      <table style="width: 100%; color: #000;">
        <tr>
          <td style="padding: 8px;"><strong>Participant Name:</strong></td>
          <td style="padding: 8px;">${escapeHtml(name)}</td>
          <td style="padding: 8px;"><strong>Meeting ID:</strong></td>
          <td style="padding: 8px;">${meetingId}</td>
        </tr>
        <tr>
          <td style="padding: 8px;"><strong>Date:</strong></td>
          <td style="padding: 8px;">${date}</td>
          <td style="padding: 8px;"><strong>Duration:</strong></td>
          <td style="padding: 8px;">${time}</td>
        </tr>
        <tr>
          <td style="padding: 8px;"><strong>Total Questions:</strong></td>
          <td style="padding: 8px;">${questions.length}</td>
          <td style="padding: 8px;"><strong>Questions Answered:</strong></td>
          <td style="padding: 8px;">${answers.length}</td>
        </tr>
      </table>
    </div>

    <div style="text-align: center; background: linear-gradient(135deg, #e8f5e9 0%, #c8e6c9 100%); padding: 25px; border-radius: 8px; margin-bottom: 30px; box-shadow: 0 2px 10px rgba(0,0,0,0.1);">
      <h2 style="color:#000; font-size: 24px; margin: 0 0 10px 0;">Overall Performance Score</h2>
      <div style="color:#6366f1; font-size: 56px; font-weight: bold; text-shadow: 2px 2px 4px rgba(0,0,0,0.1);">${avg}%</div>
      <div style="color:#000; font-size: 18px; margin-top: 10px; font-weight: 600;">
        Rating: ${avg >= 90 ? 'Outstanding ⭐⭐⭐⭐⭐' : avg >= 70 ? 'Excellent ⭐⭐⭐⭐' : avg >= 50 ? 'Good ⭐⭐⭐' : 'Needs Practice ⭐⭐'}
      </div>
    </div>

    <div style="margin-top: 30px; margin-bottom: 30px;">
      <h3 style="color:#000; border-bottom: 2px solid #6366f1; padding-bottom: 10px; margin-bottom: 20px;">
        <i class="fas fa-clipboard-list"></i> Detailed Question & Answer Responses
      </h3>
      ${answers.map((a, idx) => `
        <div style="background: #fff; border-left: 4px solid ${a.score >= 70 ? '#4caf50' : '#ff9800'}; border: 1px solid #ddd; border-radius: 8px; padding: 20px; margin-bottom: 20px; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 15px;">
            <div style="color:#6366f1; font-weight: bold; font-size: 18px;">Question ${idx + 1}</div>
            <div style="display: inline-block; padding: 6px 16px; background: ${a.score >= 70 ? '#4caf50' : '#ff9800'}; color: #fff; border-radius: 20px; font-weight: bold; font-size: 14px;">
              Score: ${a.score}%
            </div>
          </div>
          <div style="color:#000; margin-bottom: 15px; font-size: 15px; line-height: 1.6;">
            <strong>Q:</strong> ${escapeHtml(a.q)}
          </div>
          <div style="color:#000; margin-bottom: 8px; font-weight: 600; font-size: 14px;">
            <strong>Your Answer:</strong>
          </div>
          <div style="color:#000; padding: 15px; background: #f8f9fa; border-radius: 6px; line-height: 1.8; font-size: 14px; border-left: 3px solid #6366f1;">
            ${escapeHtml(a.a)}
          </div>
          <div style="margin-top: 10px; padding: 10px; background: ${a.score >= 70 ? '#e8f5e9' : '#fff3e0'}; border-radius: 6px; font-size: 13px; color: #000;">
            <strong>Keywords Matched:</strong> ${a.score}% of expected keywords were found in your response.
          </div>
        </div>
      `).join('')}
    </div>

    ${transcript && transcript.length > 0 ? `
    <div style="page-break-before: always; margin-top: 40px;">
      <h3 style="color:#000; border-bottom: 2px solid #6366f1; padding-bottom: 10px; margin-bottom: 20px;">
        <i class="fas fa-comments"></i> Complete Conversation Transcript
      </h3>
      <div style="background: #f8f9fa; padding: 20px; border-radius: 8px; font-size: 13px; line-height: 1.8;">
        ${transcript.map((t, idx) => `
          <div style="margin-bottom: 15px; padding: 12px; background: #fff; border-radius: 6px; border-left: 3px solid ${t.speaker === 'You' ? '#6366f1' : '#9ca3af'};">
            <div style="color:#000; font-weight: bold; margin-bottom: 5px;">
              <span style="color: ${t.speaker === 'You' ? '#6366f1' : '#4b5563'};">${escapeHtml(t.speaker)}</span>
              <span style="color:#999; font-size: 11px; margin-left: 10px;">[${t.time}]</span>
            </div>
            <div style="color:#000;">${escapeHtml(t.text)}</div>
          </div>
        `).join('')}
      </div>
    </div>
    ` : ''}

    <div style="margin-top: 40px; padding: 20px; background: #f0f4ff; border-radius: 8px;">
      <h3 style="color:#000; margin-top: 0;">Performance Summary & Recommendations</h3>
      <div style="color:#000; line-height: 1.8; font-size: 14px;">
        <p><strong>Strengths:</strong></p>
        <ul>
          ${answers.filter(a => a.score >= 70).length > 0 ?
            `<li>Successfully answered ${answers.filter(a => a.score >= 70).length} out of ${answers.length} questions with high confidence</li>` :
            '<li>Participated in the interview process</li>'}
          ${avg >= 70 ? '<li>Demonstrated strong understanding of key concepts</li>' : ''}
          <li>Completed the interview within ${time}</li>
        </ul>
        ${avg < 70 ? `
        <p><strong>Areas for Improvement:</strong></p>
        <ul>
          <li>Focus on including more relevant keywords in your responses</li>
          <li>Provide more detailed and structured answers</li>
          <li>Review the questions that scored below 70% and practice similar scenarios</li>
        </ul>
        ` : ''}
      </div>
    </div>

    <div style="text-align: center; margin-top: 40px; padding-top: 20px; border-top: 2px solid #e0e0e0; color: #666; font-size: 12px;">
      <p style="margin: 5px 0;"><strong>Smart Interview Pro</strong> - AI-Powered Interview Assessment Platform</p>
      <p style="margin: 5px 0;">Report Generated: ${date} | Meeting ID: ${meetingId}</p>
      <p style="margin: 5px 0; color: #999;">This is an automated assessment. Results are based on keyword matching and may not reflect complete evaluation.</p>
    </div>
  `;

  document.body.appendChild(container);
  html2canvas(container, { scale: 2, backgroundColor: '#ffffff', windowHeight: container.scrollHeight }).then(canvas => {
    document.body.removeChild(container);
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF('p', 'mm', 'a4');
    const imgData = canvas.toDataURL('image/png');
    const imgProps = pdf.getImageProperties(imgData);
    const pageWidth = pdf.internal.pageSize.getWidth() - 20;
    const pageHeight = pdf.internal.pageSize.getHeight() - 20;
    let imgHeight = (imgProps.height * pageWidth) / imgProps.width;
    let heightLeft = imgHeight;
    let position = 10;

    // Add first page
    pdf.addImage(imgData, 'PNG', 10, position, pageWidth, imgHeight);
    heightLeft -= pageHeight;

    // Add additional pages if needed
    while (heightLeft > 0) {
      position = heightLeft - imgHeight + 10;
      pdf.addPage();
      pdf.addImage(imgData, 'PNG', 10, position, pageWidth, imgHeight);
      heightLeft -= pageHeight;
    }

    pdf.save(`${escapeHtml(name).replace(/\s+/g,'_')}_Interview_Report_${date.replace(/\//g,'-')}.pdf`);
  });
};

function escapeHtml(text) {
  return text.replace(/[&<>"']/g, function (m) { return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[m]; });
}

// Generate a simple meeting id and show it
function generateMeetingId() {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}
if (meetingIdEl) meetingIdEl.textContent = generateMeetingId();

document.getElementById('replayBtn').onclick = () => {
  if (recordedChunks.length === 0) return alert("No recording!");
  const blob = new Blob(recordedChunks, { type: 'video/webm' });
  window.open(URL.createObjectURL(blob), '_blank');
};

// Camera
navigator.mediaDevices.getUserMedia({ video: true, audio: true })
  .then(stream => {
    userCamera.srcObject = stream;
    pip.style.display = 'block';
    mediaRecorder = new MediaRecorder(stream);
    mediaRecorder.ondataavailable = e => recordedChunks.push(e.data);
  })
  .catch(() => alert("Camera/Mic blocked. Using text mode."));

// Leave call
document.getElementById('leaveBtn').onclick = () => {
  if (confirm('Are you sure you want to leave this interview session?')) {
    recognition?.stop();
    synth.cancel();
    clearInterval(timerInterval);
    stopMediaTracks();
    if (isRecording) toggleRecording();
    document.getElementById('startBtn').disabled = false;
    document.getElementById('stopBtn').disabled = true;
    // Reset interview state
    currentQ = 0;
    score = 0;
    answers = [];
    transcript = [];
    chatBox.innerHTML = '';
    transcriptBox.innerHTML = '';
    gauge.data.datasets[0].data = [0, 100];
    gauge.update();
    statusBadge.textContent = "Ready";
    statusBadge.className = "status-badge glass bg-success";
  }
};

// Extras
document.getElementById('fullscreenBtn').onclick = () => document.documentElement.requestFullscreen();
document.getElementById('darkModeBtn').onclick = () => document.body.classList.toggle('bg-black');

// Chat Send
document.getElementById('sendBtn').onclick = () => {
  const msg = document.getElementById('chatInput').value.trim();
  if (msg) {
    addMessage(msg, 'user');
    addTranscript(msg, 'You');
    document.getElementById('chatInput').value = '';
  }
};

// Reactions functionality
let isHandRaised = false;
let handRaisedIndicator = null;

window.sendReaction = function(emoji) {
  const container = document.querySelector('.avatar-container');
  const reaction = document.createElement('div');
  reaction.className = 'reaction-float';
  reaction.textContent = emoji;
  reaction.style.left = Math.random() * 80 + 10 + '%';
  reaction.style.bottom = '20px';
  container.appendChild(reaction);
  setTimeout(() => reaction.remove(), 3000);
  document.getElementById('reactionsMenu').style.display = 'none';
  // Also show in chat
  addMessage(`Sent reaction: ${emoji}`, 'user');
};

document.getElementById('reactionsBtn').onclick = () => {
  const menu = document.getElementById('reactionsMenu');
  menu.style.display = menu.style.display === 'none' || !menu.style.display ? 'block' : 'none';
};

// Close reactions menu when clicking outside
document.addEventListener('click', (e) => {
  const menu = document.getElementById('reactionsMenu');
  const btn = document.getElementById('reactionsBtn');
  if (menu && btn && !menu.contains(e.target) && !btn.contains(e.target)) {
    menu.style.display = 'none';
  }
});

// Raise hand functionality
const raiseHandBtnEl = document.getElementById('raiseHandBtn');
if (raiseHandBtnEl) raiseHandBtnEl.onclick = () => {
  const container = document.querySelector('.avatar-container');

  if (!isHandRaised) {
    // Raise hand
    handRaisedIndicator = document.createElement('div');
    handRaisedIndicator.className = 'raise-hand-indicator';
    handRaisedIndicator.textContent = '✋';
    container.appendChild(handRaisedIndicator);
    raiseHandBtnEl.classList.add('btn-info');
    raiseHandBtnEl.classList.remove('btn-outline-info');
    isHandRaised = true;
    addMessage('✋ Hand raised', 'user');
    statusBadge.textContent = '✋ Hand Raised';
    statusBadge.className = 'badge bg-info fs-5 px-4 py-2 shadow cursor-pointer';

    // Auto-lower after 5 seconds
    setTimeout(() => {
      if (isHandRaised) {
        raiseHandBtnEl.click();
      }
    }, 5000);
  } else {
    // Lower hand
    if (handRaisedIndicator) {
      handRaisedIndicator.remove();
      handRaisedIndicator = null;
    }
    raiseHandBtnEl.classList.remove('btn-info');
    raiseHandBtnEl.classList.add('btn-outline-info');
    isHandRaised = false;
    addMessage('Hand lowered', 'user');
    statusBadge.textContent = 'Ready';
    statusBadge.className = 'badge bg-success fs-5 px-4 py-2 shadow cursor-pointer';
  }
};

// Participants list management
let participants = [];

function updateParticipantsList() {
  const name = participantNameInput && participantNameInput.value ? participantNameInput.value : 'You';

  // Update participants array with current status
  participants = [
    {
      name: name,
      role: 'Participant',
      status: 'online',
      audio: !isMuted,
      video: typeof isCameraOn !== 'undefined' ? isCameraOn : true
    },
    {
      name: 'AI Interviewer',
      role: 'Interviewer',
      status: 'online',
      audio: true,
      video: false
    }
  ];

  const participantsList = document.getElementById('participantsList');
  if (participantsList) {
    participantsList.innerHTML = participants.map(p => `
      <div class="d-flex align-items-center justify-content-between mb-3 p-2" style="background: rgba(255,255,255,0.05); border-radius: 8px;">
        <div class="d-flex align-items-center gap-2">
          <div class="rounded-circle bg-${p.status === 'online' ? 'success' : 'secondary'}" style="width: 10px; height: 10px;"></div>
          <div>
            <div class="fw-bold">${p.name}</div>
            <small class="text-muted">${p.role}</small>
          </div>
        </div>
        <div class="d-flex gap-2">
          <div class="text-center" title="${p.audio ? 'Microphone on' : 'Microphone off'}">
            <i class="fas fa-microphone${p.audio ? '' : '-slash'} ${p.audio ? 'text-success' : 'text-danger'}" style="font-size: 1.2rem;"></i>
          </div>
          <div class="text-center" title="${p.video ? 'Camera on' : 'Camera off'}">
            <i class="fas fa-video${p.video ? '' : '-slash'} ${p.video ? 'text-success' : 'text-danger'}" style="font-size: 1.2rem;"></i>
          </div>
        </div>
      </div>
    `).join('');
  }
}

// Update participants list when modal is opened
const participantsModalBtn = document.getElementById('participantsModalBtn');
if (participantsModalBtn) participantsModalBtn.addEventListener('click', updateParticipantsList);

// Update participants when name changes
if (participantNameInput) {
  participantNameInput.addEventListener('change', updateParticipantsList);
}

// Initialize participants list
updateParticipantsList();

// Keyboard shortcuts for mute and camera
document.addEventListener('keydown', (e) => {
  // Alt + A = Toggle Mute (like Zoom)
  if (e.altKey && e.key.toLowerCase() === 'a') {
    e.preventDefault();
    const muteBtn = document.getElementById('muteBtn');
    if (muteBtn) muteBtn.click();
  }

  // Alt + V = Toggle Video (like Zoom)
  if (e.altKey && e.key.toLowerCase() === 'v') {
    e.preventDefault();
    const cameraBtn = document.getElementById('cameraBtn');
    if (cameraBtn) cameraBtn.click();
  }

  // Alt + S = Toggle Screen Share
  if (e.altKey && e.key.toLowerCase() === 's') {
    e.preventDefault();
    const screenShareBtn = document.getElementById('screenShareBtn');
    if (screenShareBtn) screenShareBtn.click();
  }

  // Alt + H = Raise/Lower Hand
  if (e.altKey && e.key.toLowerCase() === 'h') {
    e.preventDefault();
    const raiseHandBtn = document.getElementById('raiseHandBtn');
    if (raiseHandBtn) raiseHandBtn.click();
  }
});

// Show keyboard shortcuts hint
console.log(`
🎤 Keyboard Shortcuts:
  Alt + A = Toggle Mute/Unmute
  Alt + V = Toggle Camera On/Off
  Alt + S = Toggle Screen Share
  Alt + H = Raise/Lower Hand
`);

console.log(`initialized`);