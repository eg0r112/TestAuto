// Telegram WebApp API
const tg = window.Telegram.WebApp;
tg.ready();
tg.expand();

// Глобальные переменные
let selectedRepairType = null;
let selectedTimeSlot = null;
let diagnosticSessionId = null;
let currentScreen = 'welcome-screen';

// Функция для получения API URL
function getApiUrl(path) {
    // Убираем начальный слэш если есть
    const cleanPath = path.startsWith('/') ? path.substring(1) : path;
    return `${API_BASE_URL}/${cleanPath}`;
}

// Инициализация
document.addEventListener('DOMContentLoaded', function() {
    // Устанавливаем минимальную дату на сегодня
    const today = new Date().toISOString().split('T')[0];
    document.getElementById('appointment-date').setAttribute('min', today);
    document.getElementById('appointment-date').value = today;
    
    // Загружаем типы ремонта
    loadRepairTypes();
});

// Показать экран приветствия
function showWelcomeScreen() {
    showScreen('welcome-screen');
    currentScreen = 'welcome-screen';
    selectedRepairType = null;
    selectedTimeSlot = null;
}

// Показать экран выбора типа ремонта
function showRepairTypes() {
    showScreen('repair-types-screen');
    currentScreen = 'repair-types-screen';
}

// Загрузить типы ремонта
async function loadRepairTypes() {
    try {
        const response = await fetch(getApiUrl('/api/repairtypes'));
        const repairTypes = await response.json();
        
        const listContainer = document.getElementById('repair-types-list');
        listContainer.innerHTML = '';
        
        repairTypes.forEach(type => {
            const item = document.createElement('div');
            item.className = 'repair-type-item';
            item.onclick = () => selectRepairType(type);
            item.innerHTML = `
                <h3>${type.name}</h3>
                <p>${type.description || ''}</p>
                <div class="duration">⏱ ${type.durationMinutes} минут</div>
            `;
            listContainer.appendChild(item);
        });
    } catch (error) {
        console.error('Ошибка загрузки типов ремонта:', error);
        tg.showAlert('Ошибка загрузки данных. Проверьте, что сервер запущен.');
    }
}

// Выбрать тип ремонта
function selectRepairType(type) {
    selectedRepairType = type;
    showTimeSelection();
}

// Показать экран выбора времени
function showTimeSelection() {
    showScreen('time-selection-screen');
    currentScreen = 'time-selection-screen';
    
    // Показываем информацию о выбранном ремонте
    const infoDiv = document.getElementById('selected-repair-info');
    infoDiv.innerHTML = `
        <div class="appointment-summary">
            <div class="appointment-summary-item">
                <span><strong>Тип ремонта:</strong></span>
                <span>${selectedRepairType.name}</span>
            </div>
            <div class="appointment-summary-item">
                <span><strong>Длительность:</strong></span>
                <span>${selectedRepairType.durationMinutes} минут</span>
            </div>
        </div>
    `;
    
    loadAvailableSlots();
}

// Загрузить доступные слоты времени
async function loadAvailableSlots() {
    const dateInput = document.getElementById('appointment-date');
    const date = dateInput.value;
    const duration = selectedRepairType ? selectedRepairType.durationMinutes : 60;
    
    if (!date) {
        return;
    }
    
    showLoading();
    
    try {
        const response = await fetch(getApiUrl(`/api/appointments/available-slots?date=${date}&duration=${duration}`));
        const slots = await response.json();
        
        const slotsContainer = document.getElementById('time-slots');
        slotsContainer.innerHTML = '';
        
        if (slots.length === 0) {
            slotsContainer.innerHTML = '<p style="text-align: center; color: var(--tg-theme-hint-color);">Нет доступных слотов на эту дату</p>';
            hideLoading();
            return;
        }
        
        slots.forEach(slot => {
            const slotDiv = document.createElement('div');
            slotDiv.className = 'time-slot';
            const startTime = new Date(slot.start);
            const endTime = new Date(slot.end);
            const timeStr = formatTime(startTime) + ' - ' + formatTime(endTime);
            slotDiv.textContent = timeStr;
            slotDiv.onclick = () => selectTimeSlot(slot, slotDiv);
            slotsContainer.appendChild(slotDiv);
        });
        
        hideLoading();
    } catch (error) {
        console.error('Ошибка загрузки слотов:', error);
        tg.showAlert('Ошибка загрузки доступного времени. Проверьте, что сервер запущен.');
        hideLoading();
    }
}

// Выбрать слот времени
function selectTimeSlot(slot, element) {
    // Убираем выделение с других слотов
    document.querySelectorAll('.time-slot').forEach(el => {
        el.classList.remove('selected');
    });
    
    // Выделяем выбранный слот
    element.classList.add('selected');
    selectedTimeSlot = slot;
    
    // Показываем экран ввода данных
    setTimeout(() => {
        showUserDataScreen();
    }, 300);
}

// Показать экран ввода данных пользователя
function showUserDataScreen() {
    showScreen('user-data-screen');
    currentScreen = 'user-data-screen';
    
    // Заполняем данные из Telegram, если доступны
    const user = tg.initDataUnsafe?.user;
    if (user) {
        if (user.first_name) {
            document.getElementById('user-name').value = user.first_name + (user.last_name ? ' ' + user.last_name : '');
        }
    }
    
    // Показываем сводку записи
    const summaryDiv = document.getElementById('appointment-summary');
    const startTime = new Date(selectedTimeSlot.start);
    summaryDiv.innerHTML = `
        <div class="appointment-summary-item">
            <span><strong>Тип ремонта:</strong></span>
            <span>${selectedRepairType.name}</span>
        </div>
        <div class="appointment-summary-item">
            <span><strong>Дата:</strong></span>
            <span>${formatDate(startTime)}</span>
        </div>
        <div class="appointment-summary-item">
            <span><strong>Время:</strong></span>
            <span>${formatTime(startTime)} - ${formatTime(new Date(selectedTimeSlot.end))}</span>
        </div>
    `;
}

// Создать запись
async function createAppointment() {
    const userName = document.getElementById('user-name').value.trim();
    const userPhone = document.getElementById('user-phone').value.trim();
    const description = document.getElementById('user-description').value.trim();
    
    if (!userName) {
        tg.showAlert('Пожалуйста, введите ваше имя');
        return;
    }
    
    if (!userPhone) {
        tg.showAlert('Пожалуйста, введите номер телефона');
        return;
    }
    
    const user = tg.initDataUnsafe?.user;
    const userId = user ? user.id : Math.floor(Math.random() * 1000000);
    
    showLoading();
    
    try {
        const response = await fetch(getApiUrl('/api/appointments'), {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                userId: userId,
                userName: userName,
                phone: userPhone,
                repairTypeId: selectedRepairType.id,
                startTime: selectedTimeSlot.start,
                description: description
            })
        });
        
        const result = await response.json();
        
        if (result.success) {
            showSuccessScreen(result.appointment_id);
        } else {
            tg.showAlert(result.error || 'Ошибка создания записи');
            hideLoading();
        }
    } catch (error) {
        console.error('Ошибка создания записи:', error);
        tg.showAlert('Ошибка создания записи. Проверьте, что сервер запущен.');
        hideLoading();
    }
}

// Показать экран успеха
function showSuccessScreen(appointmentId) {
    showScreen('success-screen');
    currentScreen = 'success-screen';
    
    const detailsDiv = document.getElementById('success-details');
    const startTime = new Date(selectedTimeSlot.start);
    detailsDiv.innerHTML = `
        <div class="appointment-summary">
            <div class="appointment-summary-item">
                <span><strong>Тип ремонта:</strong></span>
                <span>${selectedRepairType.name}</span>
            </div>
            <div class="appointment-summary-item">
                <span><strong>Дата:</strong></span>
                <span>${formatDate(startTime)}</span>
            </div>
            <div class="appointment-summary-item">
                <span><strong>Время:</strong></span>
                <span>${formatTime(startTime)} - ${formatTime(new Date(selectedTimeSlot.end))}</span>
            </div>
        </div>
    `;
    
    tg.HapticFeedback.notificationOccurred('success');
}

// Начать диагностику
function startDiagnostic() {
    // Устанавливаем текущий экран перед показом
    currentScreen = 'diagnostic-screen';
    showScreen('diagnostic-screen');
    
    // Показываем экран ввода описания проблемы
    document.getElementById('diagnostic-description-screen').style.display = 'block';
    document.getElementById('diagnostic-question-screen').style.display = 'none';
    document.getElementById('problem-description').value = '';
    
    // Скрываем кнопку "Назад" для вопросов
    document.getElementById('diagnostic-back-btn').style.display = 'none';
    
    // Убеждаемся, что экран загрузки скрыт
    document.getElementById('loading-screen').classList.remove('active');
}

// Отправить описание проблемы
async function submitProblemDescription() {
    const description = document.getElementById('problem-description').value.trim();
    
    if (!description || description.length < 10) {
        tg.showAlert('Пожалуйста, опишите проблему подробнее (минимум 10 символов)');
        return;
    }
    
    const user = tg.initDataUnsafe?.user;
    const userId = user ? user.id : Math.floor(Math.random() * 1000000);
    
    showLoading();
    
    try {
        const response = await fetch(getApiUrl('/api/diagnostic/start'), {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                userId: userId,
                problemDescription: description
            })
        });
        
        const result = await response.json();
        
        if (result.success) {
            diagnosticSessionId = result.session_id;
            if (result.question) {
                // Скрываем экран описания, показываем вопросы
                document.getElementById('diagnostic-description-screen').style.display = 'none';
                document.getElementById('diagnostic-question-screen').style.display = 'block';
                showDiagnosticQuestion(result.question);
            } else if (result.suggested_repair_type) {
                // Если сразу определили тип ремонта
                selectedRepairType = {
                    id: result.suggested_repair_type.id,
                    name: result.suggested_repair_type.name,
                    durationMinutes: result.suggested_repair_type.duration_minutes
                };
                tg.showAlert(`Рекомендуемый тип ремонта: ${result.suggested_repair_type.name}`);
                showTimeSelection();
            } else {
                tg.showAlert('Не удалось определить проблему. Пожалуйста, выберите тип ремонта вручную.');
                showRepairTypes();
            }
        } else {
            tg.showAlert(result.error || 'Ошибка начала диагностики');
            hideLoading();
        }
    } catch (error) {
        console.error('Ошибка начала диагностики:', error);
        tg.showAlert('Ошибка начала диагностики. Проверьте, что сервер запущен.');
        hideLoading();
    }
}

// Показать диагностический вопрос
function showDiagnosticQuestion(question) {
    hideLoading();
    
    const questionDiv = document.getElementById('diagnostic-question');
    questionDiv.innerHTML = `<div class="diagnostic-question">${question.text}</div>`;
    
    const answersDiv = document.getElementById('diagnostic-answers');
    answersDiv.innerHTML = '';
    
    // Если вопрос требует текстового ответа
    if (question.type === 'text') {
        const inputDiv = document.createElement('div');
        inputDiv.innerHTML = `
            <textarea id="diagnostic-text-answer" placeholder="Введите ваш ответ..." rows="3" style="width: 100%; padding: 12px; border-radius: 12px; border: 2px solid var(--tg-theme-hint-color, #e0e0e0); font-family: inherit; font-size: 16px;"></textarea>
            <button class="btn btn-primary" onclick="submitTextAnswer()" style="margin-top: 10px;">Отправить</button>
        `;
        answersDiv.appendChild(inputDiv);
    } else {
        // Варианты ответов Да/Нет
        const answers = ['Да', 'Нет'];
        answers.forEach(answer => {
            const btn = document.createElement('div');
            btn.className = 'diagnostic-answer-btn';
            btn.textContent = answer;
            btn.onclick = () => answerDiagnosticQuestion(answer);
            answersDiv.appendChild(btn);
        });
    }
    
    document.getElementById('diagnostic-back-btn').style.display = 'block';
}

// Отправить текстовый ответ
async function submitTextAnswer() {
    const answer = document.getElementById('diagnostic-text-answer').value.trim();
    if (!answer) {
        tg.showAlert('Пожалуйста, введите ответ');
        return;
    }
    await answerDiagnosticQuestion(answer);
}

// Ответить на диагностический вопрос
async function answerDiagnosticQuestion(answer) {
    showLoading();
    
    try {
        const response = await fetch(getApiUrl('/api/diagnostic/answer'), {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                sessionId: diagnosticSessionId,
                answer: answer
            })
        });
        
        const result = await response.json();
        
        if (result.success) {
            if (result.completed) {
                // Диагностика завершена
                if (result.suggested_repair_type) {
                    selectedRepairType = {
                        id: result.suggested_repair_type.id,
                        name: result.suggested_repair_type.name,
                        durationMinutes: result.suggested_repair_type.duration_minutes
                    };
                    tg.showAlert(`Рекомендуемый тип ремонта: ${result.suggested_repair_type.name}`);
                    showTimeSelection();
                } else {
                    tg.showAlert('Не удалось определить тип ремонта. Пожалуйста, выберите вручную.');
                    showRepairTypes();
                }
            } else {
                // Показать следующий вопрос
                showDiagnosticQuestion(result.question);
            }
        } else {
            tg.showAlert(result.error || 'Ошибка обработки ответа');
            hideLoading();
        }
    } catch (error) {
        console.error('Ошибка ответа на вопрос:', error);
        tg.showAlert('Ошибка обработки ответа. Проверьте, что сервер запущен.');
        hideLoading();
    }
}

// Вспомогательные функции
function showScreen(screenId) {
    document.querySelectorAll('.screen').forEach(screen => {
        screen.classList.remove('active');
    });
    document.getElementById(screenId).classList.add('active');
}

function showLoading() {
    showScreen('loading-screen');
}

function hideLoading() {
    // Возвращаемся к текущему экрану
    showScreen(currentScreen);
}

function formatTime(date) {
    const hours = date.getHours().toString().padStart(2, '0');
    const minutes = date.getMinutes().toString().padStart(2, '0');
    return `${hours}:${minutes}`;
}

function formatDate(date) {
    const days = ['Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота'];
    const months = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
    return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`;
}

function goBackFromTimeSelection() {
    if (selectedRepairType && !diagnosticSessionId) {
        showRepairTypes();
    } else {
        showWelcomeScreen();
    }
}

function goBackFromUserData() {
    showTimeSelection();
}

function resetApp() {
    selectedRepairType = null;
    selectedTimeSlot = null;
    diagnosticSessionId = null;
    currentScreen = 'welcome-screen';
    document.getElementById('user-name').value = '';
    document.getElementById('user-phone').value = '';
    document.getElementById('user-description').value = '';
    showWelcomeScreen();
}
