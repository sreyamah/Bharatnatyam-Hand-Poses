let video;
let handPose;
let hands = [];
let modelLoaded = false;
let detectedMudra = null;
let showGuide = true;

// Session tracking
let currentSession = {
  startTime: null,
  mudrasDetected: {},
  totalDetections: 0,
  sessionDuration: 0
};

// Persistent memory
let practiceHistory = {
  totalSessions: 0,
  totalPracticeTime: 0,
  mudrasMastered: {},
  lastVisit: null,
  achievements: [],
  favoriteTime: null
};

// Achievement system
const achievements = [
  { id: 'first_mudra', name: 'First Steps', desc: 'Detected your first mudra', unlocked: false },
  { id: 'all_mudras', name: 'Complete Set', desc: 'Performed all 8 mudras', unlocked: false },
  { id: 'master_one', name: 'Mudra Master', desc: 'Performed one mudra 50 times', unlocked: false },
  { id: 'century', name: 'Century Club', desc: 'Detected 100 mudras total', unlocked: false }
];

// Bharatanatyam mudras with translations and gestures
const mudras = [
  { 
    name: 'Pataka', 
    translation: 'Flag',
    gesture: 'Palm flat, all fingers extended',
    pattern: 'open_palm',
    difficulty: 1
  },
  { 
    name: 'Tripataka', 
    translation: 'Three Parts of Flag',
    gesture: 'Ring finger and thumb bent',
    pattern: 'tripataka_special',
    difficulty: 3
  },
  { 
    name: 'Ardhapataka', 
    translation: 'Half Flag',
    gesture: 'Ring and little finger bent down',
    pattern: 'three_extended',
    difficulty: 2
  },
  { 
    name: 'Kartarimukha', 
    translation: 'Scissor Face',
    gesture: 'Index and middle extended',
    pattern: 'peace_sign',
    difficulty: 2
  },
  { 
    name: 'Mayura', 
    translation: 'Peacock',
    gesture: 'Thumb touching ring finger',
    pattern: 'pinch',
    difficulty: 4
  },
  { 
    name: 'Ardhachandra', 
    translation: 'Half Moon',
    gesture: 'Thumb extended away from palm',
    pattern: 'half_moon',
    difficulty: 3
  },
  { 
    name: 'Musti', 
    translation: 'Fist',
    gesture: 'Closed fist',
    pattern: 'fist',
    difficulty: 1
  },
  { 
    name: 'Shikhara', 
    translation: 'Peak/Spire',
    gesture: 'Thumb extended, other fingers closed',
    pattern: 'thumbs_up',
    difficulty: 2
  }
];

let lastDetectedMudra = null;
let detectionStableFrames = 0;
let newAchievement = null;
let achievementDisplayTime = 0;

function preload() {
  handPose = ml5.handPose();
  loadPracticeHistory();
}

function setup() {
  createCanvas(windowWidth, windowHeight);
  
  video = createCapture(VIDEO);
  video.size(640, 480);
  video.hide();
  
  handPose.detectStart(video, gotHands);
  
  textFont('Times New Roman');
  
  // Initialize session
  currentSession.startTime = Date.now();
  
  // Update last visit
  practiceHistory.lastVisit = new Date().toISOString();
  savePracticeHistory();
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}

function loadPracticeHistory() {
  const stored = localStorage.getItem('bharatnatyam_practice');
  if (stored) {
    const loaded = JSON.parse(stored);
    practiceHistory = loaded;
    
    // Load achievement states
    achievements.forEach(ach => {
      if (practiceHistory.achievements.includes(ach.id)) {
        ach.unlocked = true;
      }
    });
  }
}

function savePracticeHistory() {
  localStorage.setItem('bharatnatyam_practice', JSON.stringify(practiceHistory));
}

function checkAchievements() {
  // First mudra
  if (!achievements[0].unlocked && practiceHistory.totalSessions > 0) {
    unlockAchievement('first_mudra');
  }
  
  // All mudras performed
  const uniqueMudras = Object.keys(practiceHistory.mudrasMastered).length;
  if (!achievements[1].unlocked && uniqueMudras >= 8) {
    unlockAchievement('all_mudras');
  }
  
  // Master one mudra (50 times)
  const maxCount = Math.max(...Object.values(practiceHistory.mudrasMastered), 0);
  if (!achievements[2].unlocked && maxCount >= 50) {
    unlockAchievement('master_one');
  }
  
  // 100 total detections
  const totalDetections = Object.values(practiceHistory.mudrasMastered).reduce((a, b) => a + b, 0);
  if (!achievements[3].unlocked && totalDetections >= 100) {
    unlockAchievement('century');
  }
}

function unlockAchievement(id) {
  const achievement = achievements.find(a => a.id === id);
  if (achievement && !achievement.unlocked) {
    achievement.unlocked = true;
    practiceHistory.achievements.push(id);
    newAchievement = achievement;
    achievementDisplayTime = millis();
    savePracticeHistory();
  }
}

function gotHands(results) {
  hands = results;
  
  if (hands.length > 0) {
    analyzeMudra(hands[0]);
  } else {
    detectedMudra = null;
    lastDetectedMudra = null;
    detectionStableFrames = 0;
  }
}

function analyzeMudra(hand) {
  if (!hand.keypoints || hand.keypoints.length === 0) return;
  
  const keypoints = hand.keypoints;
  
  const thumb_tip = keypoints[4];
  const index_tip = keypoints[8];
  const middle_tip = keypoints[12];
  const ring_tip = keypoints[16];
  const pinky_tip = keypoints[20];
  
  const thumb_base = keypoints[2];
  const index_base = keypoints[5];
  const middle_base = keypoints[9];
  const ring_base = keypoints[13];
  const pinky_base = keypoints[17];
  const wrist = keypoints[0];
  
  function isExtended(tip, base, wrist) {
    const tipToWrist = dist(tip.x, tip.y, wrist.x, wrist.y);
    const baseToWrist = dist(base.x, base.y, wrist.x, wrist.y);
    return tipToWrist > baseToWrist * 1.2;
  }
  
  const thumbExtended = isExtended(thumb_tip, thumb_base, wrist);
  const indexExtended = isExtended(index_tip, index_base, wrist);
  const middleExtended = isExtended(middle_tip, middle_base, wrist);
  const ringExtended = isExtended(ring_tip, ring_base, wrist);
  const pinkyExtended = isExtended(pinky_tip, pinky_base, wrist);
  
  const extendedCount = [thumbExtended, indexExtended, middleExtended, ringExtended, pinkyExtended]
    .filter(Boolean).length;
  
  const thumbIndexDist = dist(thumb_tip.x, thumb_tip.y, index_tip.x, index_tip.y);
  const thumbRingDist = dist(thumb_tip.x, thumb_tip.y, ring_tip.x, ring_tip.y);
  const avgFingerDist = 30;
  
  let detectedPattern = null;
  
  if (extendedCount === 5) {
    detectedPattern = 'open_palm';
  } else if (extendedCount === 1 && thumbExtended && !indexExtended && !middleExtended && !ringExtended && !pinkyExtended) {
    detectedPattern = 'thumbs_up';
  } else if (extendedCount === 0) {
    detectedPattern = 'fist';
  } else if (indexExtended && middleExtended && !ringExtended && !pinkyExtended && !thumbExtended) {
    detectedPattern = 'peace_sign';
  } else if (indexExtended && middleExtended && pinkyExtended && !ringExtended && !thumbExtended) {
    detectedPattern = 'tripataka_special';
  } else if (thumbExtended && indexExtended && middleExtended && !ringExtended && !pinkyExtended) {
    detectedPattern = 'three_extended';
  } else if (extendedCount === 4 && !thumbExtended) {
    detectedPattern = 'half_moon';
  } else if (thumbRingDist < avgFingerDist && indexExtended && middleExtended) {
    detectedPattern = 'pinch';
  }
  
  if (detectedPattern) {
    const mudra = mudras.find(m => m.pattern === detectedPattern);
    if (mudra) {
      // Check if detection is stable
      if (lastDetectedMudra === mudra.name) {
        detectionStableFrames++;
        
        // Only count as detected after 15 stable frames (~0.5 seconds)
        if (detectionStableFrames === 15) {
          detectedMudra = mudra;
          recordMudraDetection(mudra);
        }
      } else {
        lastDetectedMudra = mudra.name;
        detectionStableFrames = 1;
        detectedMudra = mudra;
      }
    }
  }
}

function recordMudraDetection(mudra) {
  // Update current session
  if (!currentSession.mudrasDetected[mudra.name]) {
    currentSession.mudrasDetected[mudra.name] = 0;
  }
  currentSession.mudrasDetected[mudra.name]++;
  currentSession.totalDetections++;
  
  // Update persistent history
  if (!practiceHistory.mudrasMastered[mudra.name]) {
    practiceHistory.mudrasMastered[mudra.name] = 0;
  }
  practiceHistory.mudrasMastered[mudra.name]++;
  
  checkAchievements();
  savePracticeHistory();
}

function endSession() {
  currentSession.sessionDuration = (Date.now() - currentSession.startTime) / 1000;
  practiceHistory.totalSessions++;
  practiceHistory.totalPracticeTime += currentSession.sessionDuration;
  
  // Track favorite practice time
  const hour = new Date().getHours();
  practiceHistory.favoriteTime = hour;
  
  savePracticeHistory();
}

function draw() {
  background(20, 20, 25);
  
  // Calculate aspect ratios and scaling
  const videoAspect = video.width / video.height;
  const canvasAspect = width / height;
  
  let drawWidth, drawHeight, offsetX, offsetY;
  
  if (canvasAspect > videoAspect) {
    drawWidth = width;
    drawHeight = width / videoAspect;
    offsetX = 0;
    offsetY = (height - drawHeight) / 2;
  } else {
    drawWidth = height * videoAspect;
    drawHeight = height;
    offsetX = (width - drawWidth) / 2;
    offsetY = 0;
  }
  
  // Draw video (mirrored)
  push();
  translate(offsetX + drawWidth, offsetY);
  scale(-1, 1);
  image(video, 0, 0, drawWidth, drawHeight);
  pop();
  
  const scaleX = drawWidth / video.width;
  const scaleY = drawHeight / video.height;
  
  // Draw title
  fill(0, 255, 0);
  noStroke();
  textSize(24);
  textAlign(LEFT, TOP);
  text('Bharatnatyam Hand Poses', 20, 20);
  
  // Draw practice stats
  drawStats();
  
  // Draw hand detection
  if (hands.length > 0) {
    const hand = hands[0];
    drawHandSkeleton(hand, scaleX, scaleY, offsetX, offsetY, drawWidth);
    
    const bbox = getHandBoundingBox(hand, scaleX, scaleY, offsetX, offsetY);
    
    if (bbox && detectedMudra) {
      drawDetectionBox(bbox, offsetX, drawWidth);
    }
  }
  
  // Draw achievement notification
  if (newAchievement && millis() - achievementDisplayTime < 5000) {
    drawAchievementNotification();
  }
  
  // Draw suggestions based on history
  drawPersonalizedSuggestions();
}

function drawStats() {
  // Responsive sizing based on canvas width
  const panelWidth = min(230, width * 0.25);
  const panelHeight = min(140, height * 0.25);
  const x = width - panelWidth - 20;
  const y = 20;
  
  fill(0, 0, 0, 180);
  noStroke();
  rect(x, y, panelWidth, panelHeight, 5);
  
  stroke(0, 255, 0);
  strokeWeight(2);
  noFill();
  rect(x, y, panelWidth, panelHeight, 5);
  
  fill(0, 255, 0);
  noStroke();
  
  // Responsive text sizing
  const titleSize = min(14, width * 0.018);
  const textSize1 = min(11, width * 0.014);
  
  textSize(titleSize);
  textAlign(LEFT, TOP);
  
  text('SESSION STATS', x + 10, y + 8);
  textSize(textSize1);
  
  const sessionTime = floor((Date.now() - currentSession.startTime) / 1000);
  text(`Time: ${sessionTime}s`, x + 10, y + 28);
  text(`Detections: ${currentSession.totalDetections}`, x + 10, y + 45);
  
  text('PROGRESS', x + 10, y + 68);
  text(`Total Sessions: ${practiceHistory.totalSessions}`, x + 10, y + 85);
  
  const masteredCount = Object.keys(practiceHistory.mudrasMastered).length;
  text(`Mudras Learned: ${masteredCount}/8`, x + 10, y + 102);
  
  // Progress bar
  const barWidth = panelWidth - 20;
  const barHeight = min(8, height * 0.015);
  const progress = masteredCount / 8;
  
  stroke(0, 255, 0);
  strokeWeight(1);
  noFill();
  rect(x + 10, y + 120, barWidth, barHeight);
  
  fill(0, 255, 0);
  noStroke();
  rect(x + 10, y + 120, barWidth * progress, barHeight);
}

function drawDetectionBox(bbox, offsetX, drawWidth) {
  stroke(0, 255, 0);
  strokeWeight(2);
  noFill();
  
  const mirroredMinX = offsetX + drawWidth - (bbox.maxX - offsetX);
  const mirroredMaxX = offsetX + drawWidth - (bbox.minX - offsetX);
  
  rect(mirroredMinX, bbox.minY, bbox.w, bbox.h);
  
  // Corner accents
  const cornerLen = 20;
  strokeWeight(3);
  
  line(mirroredMinX, bbox.minY, mirroredMinX + cornerLen, bbox.minY);
  line(mirroredMinX, bbox.minY, mirroredMinX, bbox.minY + cornerLen);
  line(mirroredMaxX, bbox.minY, mirroredMaxX - cornerLen, bbox.minY);
  line(mirroredMaxX, bbox.minY, mirroredMaxX, bbox.minY + cornerLen);
  line(mirroredMinX, bbox.maxY, mirroredMinX + cornerLen, bbox.maxY);
  line(mirroredMinX, bbox.maxY, mirroredMinX, bbox.maxY - cornerLen);
  line(mirroredMaxX, bbox.maxY, mirroredMaxX - cornerLen, bbox.maxY);
  line(mirroredMaxX, bbox.maxY, mirroredMaxX, bbox.maxY - cornerLen);
  
  // Label
  const labelY = bbox.minY - 10;
  const labelWidth = 320;
  const labelHeight = 100;
  const labelX = mirroredMinX;
  
  fill(0, 0, 0, 180);
  noStroke();
  rect(labelX, labelY - labelHeight, labelWidth, labelHeight);
  
  stroke(0, 255, 0);
  strokeWeight(2);
  noFill();
  rect(labelX, labelY - labelHeight, labelWidth, labelHeight);
  
  fill(0, 255, 0);
  noStroke();
  textAlign(LEFT, TOP);
  
  textSize(20);
  text(detectedMudra.name, labelX + 10, labelY - labelHeight + 10);
  
  textSize(14);
  text('Translation: ' + detectedMudra.translation, labelX + 10, labelY - labelHeight + 38);
  
  textSize(12);
  text('Gesture: ' + detectedMudra.gesture, labelX + 10, labelY - labelHeight + 60);
  
  // Show practice count
  const count = practiceHistory.mudrasMastered[detectedMudra.name] || 0;
  text(`Practiced: ${count} times`, labelX + 10, labelY - labelHeight + 78);
  
  // Scan line
  stroke(0, 255, 0, 100);
  strokeWeight(1);
  let scanY = (frameCount * 3) % bbox.h;
  line(mirroredMinX, bbox.minY + scanY, mirroredMaxX, bbox.minY + scanY);
}

function drawAchievementNotification() {
  const x = width / 2 - 200;
  const y = height - 150;
  
  fill(255, 215, 0, 230);
  noStroke();
  rect(x, y, 400, 100, 10);
  
  stroke(255, 215, 0);
  strokeWeight(3);
  noFill();
  rect(x, y, 400, 100, 10);
  
  fill(0);
  noStroke();
  textSize(20);
  textAlign(CENTER, TOP);
  text('🏆 ACHIEVEMENT UNLOCKED!', x + 200, y + 15);
  
  textSize(16);
  text(newAchievement.name, x + 200, y + 45);
  
  textSize(12);
  text(newAchievement.desc, x + 200, y + 70);
}

function drawPersonalizedSuggestions() {
  // Only show suggestions if user has some history
  if (practiceHistory.totalSessions === 0) return;
  
  const x = 20;
  const y = height - 120;
  
  fill(0, 0, 0, 180);
  noStroke();
  rect(x, y, 400, 100, 5);
  
  stroke(0, 255, 0);
  strokeWeight(2);
  noFill();
  rect(x, y, 400, 100, 5);
  
  fill(0, 255, 0);
  noStroke();
  textSize(14);
  textAlign(LEFT, TOP);
  
  // Find least practiced mudra
  const leastPracticed = mudras
    .map(m => ({ name: m.name, count: practiceHistory.mudrasMastered[m.name] || 0 }))
    .sort((a, b) => a.count - b.count)[0];
  
  text('💡 SUGGESTION', x + 10, y + 10);
  textSize(12);
  
  if (leastPracticed.count === 0) {
    text(`Try practicing: ${leastPracticed.name}`, x + 10, y + 35);
    text('You haven\'t attempted this one yet!', x + 10, y + 55);
  } else {
    text(`Focus on: ${leastPracticed.name}`, x + 10, y + 35);
    text(`Practiced only ${leastPracticed.count} times`, x + 10, y + 55);
  }
  
  const masteredCount = Object.keys(practiceHistory.mudrasMastered).length;
  if (masteredCount < 8) {
    text(`Keep going! ${8 - masteredCount} more mudras to master.`, x + 10, y + 75);
  } else {
    text('Amazing! You\'ve practiced all mudras!', x + 10, y + 75);
  }
}

function getHandBoundingBox(hand, scaleX, scaleY, offsetX, offsetY) {
  if (!hand.keypoints || hand.keypoints.length === 0) return null;
  
  let minX = Infinity, minY = Infinity;
  let maxX = -Infinity, maxY = -Infinity;
  
  for (let kp of hand.keypoints) {
    const scaledX = kp.x * scaleX + offsetX;
    const scaledY = kp.y * scaleY + offsetY;
    minX = min(minX, scaledX);
    minY = min(minY, scaledY);
    maxX = max(maxX, scaledX);
    maxY = max(maxY, scaledY);
  }
  
  const padding = 30;
  minX -= padding;
  minY -= padding;
  maxX += padding;
  maxY += padding;
  
  return { minX, minY, maxX, maxY, w: maxX - minX, h: maxY - minY };
}

function drawHandSkeleton(hand, scaleX, scaleY, offsetX, offsetY, drawWidth) {
  if (!hand.keypoints) return;
  
  const keypoints = hand.keypoints;
  
  const connections = [
    [0, 1], [1, 2], [2, 3], [3, 4],
    [0, 5], [5, 6], [6, 7], [7, 8],
    [0, 9], [9, 10], [10, 11], [11, 12],
    [0, 13], [13, 14], [14, 15], [15, 16],
    [0, 17], [17, 18], [18, 19], [19, 20],
    [5, 9], [9, 13], [13, 17]
  ];
  
  stroke(0, 255, 0, 150);
  strokeWeight(1);
  for (let i = 0; i < connections.length; i++) {
    const [startIdx, endIdx] = connections[i];
    const start = keypoints[startIdx];
    const end = keypoints[endIdx];
    
    const startX = offsetX + start.x * scaleX;
    const startY = offsetY + start.y * scaleY;
    const endX = offsetX + end.x * scaleX;
    const endY = offsetY + end.y * scaleY;
    
    line(offsetX + drawWidth - (startX - offsetX), startY, 
         offsetX + drawWidth - (endX - offsetX), endY);
  }
  
  for (let i = 0; i < keypoints.length; i++) {
    const keypoint = keypoints[i];
    const x = offsetX + keypoint.x * scaleX;
    const y = offsetY + keypoint.y * scaleY;
    
    fill(0, 255, 0, 200);
    noStroke();
    circle(offsetX + drawWidth - (x - offsetX), y, 4);
  }
}

function keyPressed() {
  if (key === 'g' || key === 'G') {
    showGuide = !showGuide;
  }
  
  if (key === ' ') {
    console.log('=== Practice Statistics ===');
    console.log('Total Sessions:', practiceHistory.totalSessions);
    console.log('Total Practice Time:', floor(practiceHistory.totalPracticeTime), 'seconds');
    console.log('Mudras Mastered:', practiceHistory.mudrasMastered);
    console.log('Achievements:', practiceHistory.achievements);
  }
}

window.addEventListener('beforeunload', endSession);
