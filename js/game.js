const socket = io();
let myTurn = false;
let currentBlock = null;
let turnCountdown = null;
let timeLeft = 60;

const boardEl = document.getElementById('game-board');
const turnIndicator = document.getElementById('turn-indicator');
const playerListEl = document.getElementById('player-list-container');
const scoreboardEl = document.getElementById('scoreboard-container');
const statusEl = document.getElementById('game-status');
const blockPreview = document.getElementById('current-block-preview');
const blockDesc = document.getElementById('block-desc');
const joinBtn = document.getElementById('join-btn');
const nameInput = document.getElementById('player-name-input');
const timerFill = document.getElementById('turn-timer-fill');
const timerText = document.getElementById('turn-timer-text');
const joinArea = document.getElementById('join-area');
const msgListEl = document.getElementById('game-messages-list');

function addMessage(text) {
    const msgDiv = document.createElement('div');
    msgDiv.className = 'msg-item';
    msgDiv.textContent = text;
    msgListEl.appendChild(msgDiv);
    msgListEl.scrollTop = msgListEl.scrollHeight;
    while (msgListEl.children.length > 20) {
        msgListEl.removeChild(msgListEl.firstChild);
    }
}

function clearCountdown() {
    if (turnCountdown) {
        clearInterval(turnCountdown);
        turnCountdown = null;
    }
    if (timerFill) timerFill.style.width = '0%';
    if (timerText) timerText.textContent = '0s';
}

function updateCountdownDisplay(seconds) {
    if (!timerFill || !timerText) return;
    const percentage = (seconds / 60) * 100;
    timerFill.style.width = percentage + '%';
    timerText.textContent = seconds + 's';
    if (seconds <= 10) {
        timerFill.style.background = '#d96c6c';
    } else {
        timerFill.style.background = '#6cd98b';
    }
}

function startCountdown() {
    clearCountdown();
    timeLeft = 60;
    updateCountdownDisplay(timeLeft);
    turnCountdown = setInterval(function() {
        timeLeft--;
        updateCountdownDisplay(timeLeft);
        if (timeLeft <= 0) {
            clearCountdown();
            statusEl.textContent = 'Time is up! You will be removed shortly.';
        }
    }, 1000);
}

function createBoard() {
    boardEl.innerHTML = '';
    for (var i = 0; i < 16; i++) {
        (function(index) {
            var cell = document.createElement('div');
            cell.className = 'cell';
            cell.dataset.index = index;
            cell.addEventListener('click', function() {
                if (cell.classList.contains('filled')) {
                    statusEl.textContent = 'This cell is already occupied.';
                    return;
                }
                if (!myTurn || !currentBlock) {
                    statusEl.textContent = 'Not your turn or no block available.';
                    return;
                }
                socket.emit('placeBlock', { index: parseInt(index) });
                myTurn = false;
                currentBlock = null;
                blockPreview.style.background = '#c8aa97';
                blockDesc.textContent = '—';
                statusEl.textContent = 'Block placed. Waiting for next turn...';
                clearCountdown();
            });
            boardEl.appendChild(cell);
        })(i);
    }
}
createBoard();

function renderBoard(board) {
    var cells = boardEl.children;
    for (var i = 0; i < 16; i++) {
        var cell = cells[i];
        var block = board[i];
        cell.className = 'cell' + (block ? ' filled' : '');
        if (block) {
            var colorMap = {
                red: '#d96c6c',
                blue: '#6c8fd9',
                green: '#6cd98b',
                yellow: '#d9c86c'
            };
            var shapeMap = {
                circle: '●',
                square: '■',
                triangle: '▲',
                star: '★'
            };
            cell.textContent = shapeMap[block.shape] || '?';
            cell.style.background = colorMap[block.color] || '#ccc';
            cell.style.color = '#fff';
            cell.style.textShadow = '0 2px 4px rgba(0,0,0,0.2)';
            cell.style.fontSize = '2rem';
            cell.style.display = 'flex';
            cell.style.alignItems = 'center';
            cell.style.justifyContent = 'center';
        } else {
            cell.textContent = '';
            cell.style.background = '#fffcf9';
        }
    }
}

function renderPlayers(players, scores, currentIndex) {
    if (!players.length) {
        playerListEl.innerHTML = '<div class="player-item"><span>No players</span></div>';
        turnIndicator.textContent = 'Waiting for players...';
        return;
    }
    var html = '';
    for (var i = 0; i < players.length; i++) {
        var p = players[i];
        var isTurn = i === currentIndex;
        var activeClass = isTurn ? 'active-player' : '';
        var finger = isTurn ? '<span class="finger">👉</span>' : '';
        html += '<div class="player-item ' + activeClass + '"><div class="player-name">' + finger + p.name + '</div></div>';
    }
    playerListEl.innerHTML = html;
    var currentPlayer = players[currentIndex];
    turnIndicator.textContent = currentPlayer ? currentPlayer.name + "'s turn" : 'Waiting...';

    var scoreHtml = '';
    for (var j = 0; j < players.length; j++) {
        var player = players[j];
        scoreHtml += '<div class="score-item"><span>' + player.name + '</span><span>' + (scores[player.id] || 0) + '</span></div>';
    }
    scoreboardEl.innerHTML = scoreHtml;
}

socket.on('gameState', function(state) {
    renderBoard(state.board);
    renderPlayers(state.players, state.scores, state.currentTurnIndex);
    if (!myTurn) {
        clearCountdown();
    }
});

socket.on('yourTurn', function(block) {
    currentBlock = block;
    myTurn = true;
    var colorMap = {
        red: '#d96c6c',
        blue: '#6c8fd9',
        green: '#6cd98b',
        yellow: '#d9c86c'
    };
    var shapeMap = {
        circle: '●',
        square: '■',
        triangle: '▲',
        star: '★'
    };
    blockPreview.style.background = colorMap[block.color] || '#ccc';
    blockPreview.textContent = shapeMap[block.shape] || '?';
    blockPreview.style.color = '#fff';
    blockPreview.style.textShadow = '0 2px 4px rgba(0,0,0,0.2)';
    blockPreview.style.fontSize = '3rem';
    blockPreview.style.display = 'flex';
    blockPreview.style.alignItems = 'center';
    blockPreview.style.justifyContent = 'center';
    blockDesc.textContent = block.color + ' ' + block.shape;
    statusEl.textContent = '✨ Your turn! Click an empty cell.';
    startCountdown();
});

socket.on('scoreEarned', function(points) {
    statusEl.textContent = '+' + points + ' points! ' + statusEl.textContent;
});

socket.on('message', function(msg) {
    addMessage(msg);
});

socket.on('kicked', function(reason) {
    alert('You have been removed from the game: ' + reason);
    window.location.reload();
});

joinBtn.addEventListener('click', function() {
    var name = nameInput.value.trim();
    if (!name) {
        alert('Please enter a display name.');
        return;
    }
    socket.emit('joinGame', name);
    joinBtn.disabled = true;
    nameInput.disabled = true;
    joinArea.style.display = 'none';
    statusEl.textContent = '🎉 You are playing as ' + name;
});

window.addEventListener('beforeunload', function() {
    clearCountdown();
});