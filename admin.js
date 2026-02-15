// Telegram WebApp API
const tg = window.Telegram.WebApp;
tg.ready();
tg.expand();

let selectedAppointment = null;
let selectedRescheduleSlot = null;

// Функция для получения API URL
function getApiUrl(path) {
    const cleanPath = path.startsWith('/') ? path.substring(1) : path;
    return `${API_BASE_URL}/${cleanPath}`;
}

// Инициализация
document.addEventListener('DOMContentLoaded', function() {
    const today = new Date().toISOString().split('T')[0];
    document.getElementById('admin-date').setAttribute('min', today);
    document.getElementById('admin-date').value = today;
    loadAppointments();
});

// Загрузить записи на выбранную дату
async function loadAppointments() {
    const date = document.getElementById('admin-date').value;
    if (!date) return;

    try {
        const response = await fetch(getApiUrl(`/api/admin/appointments?date=${date}`));
        const appointments = await response.json();

        const listContainer = document.getElementById('appointments-list');
        listContainer.innerHTML = '';

        if (appointments.length === 0) {
            listContainer.innerHTML = '<p style="text-align: center; color: var(--tg-theme-hint-color);">Нет записей на эту дату</p>';
            return;
        }

        appointments.forEach(appointment => {
            const card = document.createElement('div');
            card.className = 'appointment-card';
            
            const startTime = new Date(appointment.start_time);
            const endTime = new Date(appointment.end_time);
            
            card.innerHTML = `
                <div class="appointment-header">
                    <div class="appointment-time">
                        ${formatTime(startTime)} - ${formatTime(endTime)}
                    </div>
                    <span class="appointment-status ${appointment.status}">
                        ${getStatusText(appointment.status)}
                    </span>
                </div>
                <div class="appointment-info">
                    <div class="appointment-info-item">
                        <span><strong>Клиент:</strong></span>
                        <span>${appointment.user_name || 'Не указано'}</span>
                    </div>
                    <div class="appointment-info-item">
                        <span><strong>Телефон:</strong></span>
                        <span>${appointment.phone || 'Не указано'}</span>
                    </div>
                    <div class="appointment-info-item">
                        <span><strong>Тип ремонта:</strong></span>
                        <span>${appointment.repair_type_name}</span>
                    </div>
                    ${appointment.description ? `
                    <div class="appointment-info-item">
                        <span><strong>Описание:</strong></span>
                        <span>${appointment.description}</span>
                    </div>
                    ` : ''}
                </div>
                ${appointment.status === 'scheduled' ? `
                <div class="appointment-actions">
                    <button class="btn btn-primary" onclick="openRescheduleModal(${appointment.id})">
                        Перенести
                    </button>
                    <button class="btn btn-secondary" onclick="completeAppointment(${appointment.id})">
                        Завершить
                    </button>
                </div>
                ` : ''}
            `;
            
            listContainer.appendChild(card);
        });
    } catch (error) {
        console.error('Ошибка загрузки записей:', error);
        tg.showAlert('Ошибка загрузки записей. Проверьте, что сервер запущен.');
    }
}

// Открыть модальное окно для переноса
async function openRescheduleModal(appointmentId) {
    selectedAppointment = appointmentId;
    selectedRescheduleSlot = null;
    
    try {
        const response = await fetch(getApiUrl(`/api/admin/appointments/${appointmentId}`));
        const appointment = await response.json();
        
        const infoDiv = document.getElementById('reschedule-appointment-info');
        const startTime = new Date(appointment.start_time);
        infoDiv.innerHTML = `
            <div class="appointment-info">
                <div class="appointment-info-item">
                    <span><strong>Клиент:</strong></span>
                    <span>${appointment.user_name}</span>
                </div>
                <div class="appointment-info-item">
                    <span><strong>Текущее время:</strong></span>
                    <span>${formatTime(startTime)} - ${formatTime(new Date(appointment.end_time))}</span>
                </div>
                <div class="appointment-info-item">
                    <span><strong>Тип ремонта:</strong></span>
                    <span>${appointment.repair_type_name} (${appointment.repair_type_duration} мин)</span>
                </div>
            </div>
        `;
        
        const today = new Date().toISOString().split('T')[0];
        document.getElementById('reschedule-date').setAttribute('min', today);
        document.getElementById('reschedule-date').value = today;
        
        document.getElementById('reschedule-modal').classList.add('active');
        loadRescheduleSlots();
    } catch (error) {
        console.error('Ошибка загрузки записи:', error);
        tg.showAlert('Ошибка загрузки данных записи. Проверьте, что сервер запущен.');
    }
}

// Закрыть модальное окно
function closeRescheduleModal() {
    document.getElementById('reschedule-modal').classList.remove('active');
    selectedAppointment = null;
    selectedRescheduleSlot = null;
}

// Загрузить доступные слоты для переноса
async function loadRescheduleSlots() {
    const date = document.getElementById('reschedule-date').value;
    if (!date || !selectedAppointment) return;

    try {
        const appointmentResponse = await fetch(getApiUrl(`/api/admin/appointments/${selectedAppointment}`));
        const appointment = await appointmentResponse.json();
        
        const response = await fetch(
            getApiUrl(`/api/appointments/available-slots?date=${date}&duration=${appointment.repair_type_duration}&excludeId=${selectedAppointment}`)
        );
        const slots = await response.json();

        const slotsContainer = document.getElementById('reschedule-time-slots');
        slotsContainer.innerHTML = '';

        if (slots.length === 0) {
            slotsContainer.innerHTML = '<p style="text-align: center; color: var(--tg-theme-hint-color);">Нет доступных слотов на эту дату</p>';
            return;
        }

        slots.forEach(slot => {
            const slotDiv = document.createElement('div');
            slotDiv.className = 'time-slot';
            const startTime = new Date(slot.start);
            const endTime = new Date(slot.end);
            const timeStr = formatTime(startTime) + ' - ' + formatTime(endTime);
            slotDiv.textContent = timeStr;
            slotDiv.onclick = () => {
                document.querySelectorAll('#reschedule-time-slots .time-slot').forEach(el => {
                    el.classList.remove('selected');
                });
                slotDiv.classList.add('selected');
                selectedRescheduleSlot = slot;
            };
            slotsContainer.appendChild(slotDiv);
        });
    } catch (error) {
        console.error('Ошибка загрузки слотов:', error);
        tg.showAlert('Ошибка загрузки доступного времени. Проверьте, что сервер запущен.');
    }
}

// Подтвердить перенос
async function confirmReschedule() {
    if (!selectedRescheduleSlot || !selectedAppointment) {
        tg.showAlert('Пожалуйста, выберите время');
        return;
    }

    try {
        const response = await fetch(getApiUrl(`/api/appointments/${selectedAppointment}/reschedule`), {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                newStartTime: selectedRescheduleSlot.start
            })
        });

        const result = await response.json();

        if (result.success) {
            tg.showAlert('Запись успешно перенесена');
            closeRescheduleModal();
            loadAppointments();
        } else {
            tg.showAlert(result.error || 'Ошибка переноса записи');
        }
    } catch (error) {
        console.error('Ошибка переноса:', error);
        tg.showAlert('Ошибка переноса записи. Проверьте, что сервер запущен.');
    }
}

// Завершить запись
async function completeAppointment(appointmentId) {
    if (!confirm('Завершить эту запись?')) return;

    try {
        const response = await fetch(getApiUrl(`/api/admin/appointments/${appointmentId}/complete`), {
            method: 'POST'
        });

        const result = await response.json();

        if (result.success) {
            tg.showAlert('Запись завершена');
            loadAppointments();
        } else {
            tg.showAlert(result.error || 'Ошибка завершения записи');
        }
    } catch (error) {
        console.error('Ошибка завершения:', error);
        tg.showAlert('Ошибка завершения записи. Проверьте, что сервер запущен.');
    }
}

// Вспомогательные функции
function formatTime(date) {
    const hours = date.getHours().toString().padStart(2, '0');
    const minutes = date.getMinutes().toString().padStart(2, '0');
    return `${hours}:${minutes}`;
}

function getStatusText(status) {
    const statusMap = {
        'scheduled': 'Запланировано',
        'completed': 'Завершено',
        'cancelled': 'Отменено',
        'rescheduled': 'Перенесено'
    };
    return statusMap[status] || status;
}

// Обработчик изменения даты для переноса
document.getElementById('reschedule-date').addEventListener('change', loadRescheduleSlots);
