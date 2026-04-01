/// ===== КОНФИГУРАЦИЯ SUPABASE =====
const SUPABASE_URL = 'https://jsruceilvfliuvcqkfte.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_8rhY5Udu2XJSNbnCt-crcQ_IJNG37ys';

let _supabase = null;
if (typeof supabase !== 'undefined') {
    _supabase = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
}

// ===== КОНФИГУРАЦИЯ TELEGRAM =====
const TELEGRAM_BOT_TOKEN = '8653107123:AAGawyVnJi7QufvB257e-qnOJBusiIvx9k0';

// Массив получателей - используем username
const TELEGRAM_RECIPIENTS = [
  { username: '@peoeprp', name: 'Анна' },
  { username: '@lireunova', name: 'Алина' }
];

// Кэш для username -> chat_id
const usernameCache = new Map();

// ===== ПОЛУЧЕНИЕ CHAT_ID ПО USERNAME =====
async function getChatIdByUsername(username) {
  // Убираем @ если есть
  const cleanUsername = username.replace('@', '');
  
  // Проверяем кэш
  if (usernameCache.has(cleanUsername)) {
    return usernameCache.get(cleanUsername);
  }
  
  try {
    console.log(`🔍 Ищу пользователя @${cleanUsername}...`);
    
    const response = await fetch(
      `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/getChat?chat_id=@${cleanUsername}`
    );
    const data = await response.json();
    
    if (data.ok) {
      const chatId = data.result.id;
      usernameCache.set(cleanUsername, chatId);
      console.log(`✅ Найден ID для @${cleanUsername}: ${chatId}`);
      return chatId;
    } else {
      console.error(`❌ Не найден пользователь @${cleanUsername}:`, data.description);
      return null;
    }
  } catch (error) {
    console.error(`❌ Ошибка получения ID для @${cleanUsername}:`, error);
    return null;
  }
}

// ===== ОТПРАВКА СООБЩЕНИЯ В TELEGRAM (РАБОТАЕТ С USERNAME) =====
async function sendTelegramMessage(recipient, message) {
  let chatId = null;
  
  // Если передан объект с username
  if (typeof recipient === 'object' && recipient.username) {
    chatId = await getChatIdByUsername(recipient.username);
  } 
  // Если передан username строкой
  else if (typeof recipient === 'string' && recipient.startsWith('@')) {
    chatId = await getChatIdByUsername(recipient);
  }
  // Если передан числовой ID
  else if (typeof recipient === 'string' && /^\d+$/.test(recipient)) {
    chatId = recipient;
  }
  
  if (!chatId) {
    console.error('❌ Не удалось определить chat_id для:', recipient);
    return false;
  }
  
  try {
    const response = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        chat_id: chatId,
        text: message,
        parse_mode: 'HTML',
        disable_web_page_preview: true
      })
    });
    
    const result = await response.json();
    
    if (result.ok) {
      console.log(`✅ Сообщение отправлено в чат ${chatId}`);
      return true;
    } else {
      console.error('❌ Ошибка Telegram API:', result.description);
      return false;
    }
  } catch (error) {
    console.error('❌ Ошибка сети при отправке в Telegram:', error);
    return false;
  }
}

// ===== ОТПРАВКА ВСЕМ ПОЛУЧАТЕЛЯМ =====
async function sendToAllRecipients(data) {
  const message = formatTelegramMessage(data);
  const results = [];
  
  console.log(`📤 Отправка сообщения ${TELEGRAM_RECIPIENTS.length} получателям...`);
  
  for (const recipient of TELEGRAM_RECIPIENTS) {
    try {
      const success = await sendTelegramMessage(recipient, message);
      results.push({
        recipient: recipient.name,
        username: recipient.username,
        success: success
      });
      console.log(`Сообщение для ${recipient.name} (${recipient.username}): ${success ? '✅ отправлено' : '❌ не отправлено'}`);
    } catch (error) {
      console.error(`Ошибка отправки для ${recipient.name}:`, error);
      results.push({
        recipient: recipient.name,
        username: recipient.username,
        success: false,
        error: error.message
      });
    }
  }
  
  return results;
}

// ===== ФОРМАТИРОВАНИЕ СООБЩЕНИЯ =====
function formatTelegramMessage(data) {
  const now = new Date();
  const formattedDate = now.toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
  
  return `
📬 <b>НОВОЕ ОБРАЩЕНИЕ С САЙТА EAT!</b>
━━━━━━━━━━━━━━━━━━━━━━━━━━━

👤 <b>Клиент:</b> ${escapeHtml(data.name)}
📞 <b>Телефон:</b> ${escapeHtml(data.phone)}
✉️ <b>Email:</b> ${escapeHtml(data.email)}
💬 <b>Сообщение:</b>
${escapeHtml(data.message)}

━━━━━━━━━━━━━━━━━━━━━━━━━━━
🕐 <b>Время:</b> ${formattedDate}
🌐 <b>Источник:</b> Сайт Eat!

<b>Действия:</b>
📞 <a href="tel:${data.phone.replace(/\D/g, '')}">Позвонить</a>
✉️ <a href="mailto:${data.email}">Написать email</a>
  `;
}

// ===== ТЕСТОВАЯ ФУНКЦИЯ ДЛЯ ПРОВЕРКИ TELEGRAM =====
async function testTelegramConnection() {
  console.log('🔍 Тестирование подключения к Telegram...\n');
  console.log('🤖 Токен бота:', TELEGRAM_BOT_TOKEN.substring(0, 10) + '...');
  
  // Проверяем бота
  try {
    const botResponse = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/getMe`);
    const botData = await botResponse.json();
    if (botData.ok) {
      console.log(`✅ Бот подключен: @${botData.result.username}`);
    } else {
      console.error('❌ Бот не найден. Проверьте токен!');
      return;
    }
  } catch (error) {
    console.error('❌ Не удалось подключиться к Telegram API:', error);
    return;
  }
  
  // Проверяем каждого получателя
  for (const recipient of TELEGRAM_RECIPIENTS) {
    console.log(`\n📌 Проверка получателя: ${recipient.name} (${recipient.username})`);
    const chatId = await getChatIdByUsername(recipient.username);
    if (chatId) {
      console.log(`✅ Может получать сообщения. Chat ID: ${chatId}`);
    } else {
      console.log(`❌ НЕ МОЖЕТ получать сообщения. Причины:`);
      console.log(`   • Пользователь не начал диалог с ботом`);
      console.log(`   • Или username не существует`);
      console.log(`   • Или бот заблокирован`);
    }
  }
}

document.addEventListener("DOMContentLoaded", () => {
  
  // Запускаем тест Telegram при загрузке (для отладки)
  setTimeout(() => {
    testTelegramConnection();
  }, 1000);
  
  // ===== 1. ЗАГРУЗКА ОТЗЫВОВ =====
  if (_supabase) {
    loadDynamicFeedbacks();
  } else {
    console.error("Supabase SDK не найден. Проверьте подключение скрипта в HTML.");
  }

  // ===== 2. БУРГЕР-МЕНЮ =====
  const burger = document.getElementById('burgerMenu');
  const navList = document.querySelector('.nav ul');
  if (burger && navList) {
    burger.addEventListener('click', () => {
      navList.classList.toggle('active');
    });
  }

  // ===== 3. РАСКРЫТИЕ ОТЗЫВОВ =====
  document.addEventListener('click', (e) => {
    if (e.target.classList.contains('expand-btn')) {
      const button = e.target;
      const reviewText = button.previousElementSibling;
      if (reviewText && reviewText.classList.contains('review-text')) {
        reviewText.classList.toggle('expanded');
        button.textContent = reviewText.classList.contains('expanded') ? '×' : '...';
      }
    }
  });

  // ===== 4. ОБЩИЙ НАБЛЮДАТЕЛЬ ДЛЯ АНИМАЦИЙ =====
  const appearanceObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add("visible");
        appearanceObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.15 });

  document.querySelectorAll(".animate-on-scroll").forEach(el => appearanceObserver.observe(el));

  // ===== 5. АНИМАЦИИ ДЛЯ СПИСКОВ =====
  const setupListObserver = (sectionSelector, itemSelector, delayBase) => {
    const section = document.querySelector(sectionSelector);
    if (!section) return;

    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          const items = entry.target.querySelectorAll(itemSelector);
          items.forEach((item, index) => {
            item.style.setProperty('--delay', `${index * delayBase}s`);
            setTimeout(() => item.classList.add('visible'), index * (delayBase * 1000));
          });
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.2 });

    observer.observe(section);
  };

  setupListObserver('.you-can', '.you-box', 0.25);
  setupListObserver('.community-block', '.community-list li', 0.3);

  // ===== 6. АНИМАЦИЯ ГЕРОЙ-СЕКЦИИ =====
  const heroSection = document.querySelector('.hero');
  if (heroSection) {
    const heroImg = heroSection.querySelector('.hero-image img');
    const heroTextTop = heroSection.querySelector('.hero-text-top');
    const buttonBlock = heroSection.querySelector('.button-wrapper-left');
    const infoBoxes = heroSection.querySelectorAll('.info-box');

    const heroObserver = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting) {
        if (heroImg) heroImg.classList.add('animate-in');
        setTimeout(() => heroTextTop?.classList.add('visible'), 1000);
        setTimeout(() => buttonBlock?.classList.add('visible'), 1500);
        infoBoxes.forEach((box, i) => {
          setTimeout(() => box.classList.add('visible'), 1900 + i * 300);
        });
        heroObserver.unobserve(heroSection);
      }
    }, { threshold: 0.3 });
    heroObserver.observe(heroSection);
  }

  // ===== 7. МАСКА ТЕЛЕФОНА =====
  const phoneInput = document.querySelector('input[type="tel"]');
  if (phoneInput) {
    phoneInput.addEventListener('input', (e) => {
      let value = e.target.value.replace(/\D/g, '');
      
      if (value.length > 11) {
        value = value.slice(0, 11);
      }
      
      if (value.length > 0) {
        if (value[0] === '8') {
          value = '7' + value.slice(1);
        }
        if (value[0] !== '7') {
          value = '7' + value;
        }
        
        let formatted = '+7';
        if (value.length > 1) {
          formatted += ' (' + value.substring(1, 4);
        }
        if (value.length > 4) {
          formatted += ') ' + value.substring(4, 7);
        }
        if (value.length > 7) {
          formatted += '-' + value.substring(7, 9);
        }
        if (value.length > 9) {
          formatted += '-' + value.substring(9, 11);
        }
        
        e.target.value = formatted;
      } else {
        e.target.value = '';
      }
    });
    
    phoneInput.addEventListener('paste', (e) => {
      e.preventDefault();
      const pastedText = (e.clipboardData || window.clipboardData).getData('text');
      const cleaned = pastedText.replace(/\D/g, '');
      if (cleaned) {
        phoneInput.value = cleaned;
        const inputEvent = new Event('input', { bubbles: true });
        phoneInput.dispatchEvent(inputEvent);
      }
    });
  }

  // ===== 8. ВАЛИДАЦИЯ EMAIL =====
  function validateEmail(email) {
    const emailRegex = /^[^\s@]+@([^\s@]+\.)+[^\s@]+$/;
    return emailRegex.test(email);
  }

  // ===== 9. ОТПРАВКА ФОРМЫ (С ИНТЕГРАЦИЕЙ TELEGRAM) =====
  const contactForm = document.querySelector('.contact-form');
  const submitButton = document.querySelector('.submit-button');

  if (submitButton && contactForm) {
    submitButton.addEventListener('click', async (e) => {
      e.preventDefault();
      
      const nameInput = contactForm.querySelector('input[type="text"]');
      const phoneInputField = contactForm.querySelector('input[type="tel"]');
      const emailInput = contactForm.querySelector('input[type="email"]');
      const msgInput = contactForm.querySelector('textarea');
      
      const inputs = [nameInput, phoneInputField, emailInput, msgInput];
      let isValid = true;

      // Сброс стилей
      inputs.forEach(input => {
        if (input) {
          input.style.borderColor = '#F2A2A2';
          input.style.borderWidth = '2px';
        }
      });

      // Проверка имени
      if (!nameInput.value.trim()) {
        isValid = false;
        nameInput.style.borderColor = '#ff6b6b';
      }

      // Проверка телефона
      const phoneDigits = phoneInputField.value.replace(/\D/g, '');
      if (phoneDigits.length < 11) {
        isValid = false;
        phoneInputField.style.borderColor = '#ff6b6b';
      }

      // Проверка email
      const emailValue = emailInput.value.trim();
      if (!emailValue || !validateEmail(emailValue)) {
        isValid = false;
        emailInput.style.borderColor = '#ff6b6b';
      }

      // Проверка сообщения
      if (!msgInput.value.trim()) {
        isValid = false;
        msgInput.style.borderColor = '#ff6b6b';
      }

      if (!isValid) {
        const errorMsg = document.querySelector('.form-error-message');
        if (errorMsg) errorMsg.remove();
        
        const errorDiv = document.createElement('div');
        errorDiv.className = 'form-error-message';
        errorDiv.textContent = 'Пожалуйста, заполните все поля корректно.';
        errorDiv.style.cssText = 'color:#ff6b6b; margin-top:10px; font-size:14px; text-align:center;';
        contactForm.appendChild(errorDiv);
        
        setTimeout(() => errorDiv.remove(), 3000);
        return;
      }

      // Подготовка данных
      const formData = {
        name: nameInput.value.trim(),
        phone: phoneInputField.value,
        email: emailValue,
        message: msgInput.value.trim()
      };
      
      try {
        submitButton.textContent = "Отправка...";
        submitButton.disabled = true;
        
        let supabaseSuccess = false;
        let telegramSuccess = false;
        
        // 1. Сохраняем в Supabase
        if (_supabase) {
          try {
            const { error } = await _supabase
              .from('contact_requests')
              .insert([{
                full_name: formData.name,
                phone: formData.phone,
                email: formData.email,
                message: formData.message
              }]);
            
            if (!error) {
              supabaseSuccess = true;
              console.log('✅ Данные сохранены в Supabase');
            } else {
              console.error('❌ Ошибка Supabase:', error);
            }
          } catch (err) {
            console.error('❌ Ошибка при сохранении в Supabase:', err);
          }
        }
        
        // 2. Отправляем в Telegram
        try {
          const telegramResults = await sendToAllRecipients(formData);
          telegramSuccess = telegramResults.some(r => r.success);
          
          if (telegramSuccess) {
            console.log('✅ Сообщения отправлены в Telegram');
          } else {
            console.warn('⚠️ Не удалось отправить сообщения в Telegram');
          }
        } catch (err) {
          console.error('❌ Ошибка при отправке в Telegram:', err);
        }
        
        // Показываем успех, если хотя бы один способ сработал
        if (supabaseSuccess || telegramSuccess) {
          contactForm.reset();
          showModal();
        } else {
          throw new Error('Не удалось отправить сообщение. Попробуйте позже.');
        }
        
      } catch (err) {
        console.error("Ошибка:", err);
        const errorDiv = document.createElement('div');
        errorDiv.className = 'form-error-message';
        errorDiv.textContent = err.message || 'Произошла ошибка. Попробуйте позже.';
        errorDiv.style.cssText = 'color:#ff6b6b; margin-top:10px; font-size:14px; text-align:center;';
        contactForm.appendChild(errorDiv);
        setTimeout(() => errorDiv.remove(), 3000);
      } finally {
        submitButton.textContent = "Отправить";
        submitButton.disabled = false;
      }
    });
  }

  // ===== 10. ДИНАМИЧЕСКАЯ ЗАГРУЗКА ОТЗЫВОВ =====
  async function loadDynamicFeedbacks() {
    const reviewsGrid = document.querySelector(".reviews-grid");
    if (!reviewsGrid) return;

    try {
      const { data: feedbacks, error } = await _supabase
        .from('feedbacks')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      if (!feedbacks || feedbacks.length === 0) {
        reviewsGrid.innerHTML = '<div class="no-reviews">Пока нет отзывов. Станьте первым!</div>';
        return;
      }

      reviewsGrid.innerHTML = '';
      feedbacks.forEach(item => {
        const stars = '★'.repeat(item.rating || 5) + '☆'.repeat(5 - (item.rating || 5));
        const card = document.createElement('div');
        card.className = 'review-card';
        card.innerHTML = `
          <img src="${item.avatar_url || 'img/logo.png'}" alt="${item.name}" class="review-avatar">
          <div class="review-content">
            <h3>${escapeHtml(item.name || 'Аноним')}</h3>
            <div class="stars">${stars}</div>
            <p class="review-text" style="visibility: hidden;">${escapeHtml(item.comment || '')}</p>
            <button class="expand-btn">...</button>
          </div>
        `;
        reviewsGrid.appendChild(card);
      });

      const cards = Array.from(reviewsGrid.querySelectorAll(".review-card"));
      
      const reviewObserver = new IntersectionObserver((entries) => {
        if (entries[0].isIntersecting) {
          animateReviewsSequentially(cards, 20);
          reviewObserver.unobserve(reviewsGrid);
        }
      }, { threshold: 0.1 });
      
      reviewObserver.observe(reviewsGrid);

    } catch (err) {
      console.error("Ошибка загрузки отзывов:", err.message);
      reviewsGrid.innerHTML = '<div class="error-message">Не удалось загрузить отзывы. Попробуйте позже.</div>';
    }
  }

  // ===== 11. АНИМАЦИЯ ОТЗЫВОВ =====
  function animateReviewsSequentially(cards, speed) {
    let current = 0;
    
    function showNextCard() {
      if (current >= cards.length) return;
      
      const card = cards[current];
      const textEl = card.querySelector(".review-text");
      if (!textEl) { 
        current++; 
        showNextCard(); 
        return; 
      }

      const fullText = textEl.textContent.trim();
      textEl.textContent = "";
      textEl.style.visibility = "visible";
      card.classList.add("visible", "typing");

      let i = 0;
      const interval = setInterval(() => {
        if (i < fullText.length) {
          textEl.textContent += fullText[i];
          i++;
        } else {
          clearInterval(interval);
          card.classList.remove("typing");
          current++;
          setTimeout(showNextCard, 300);
        }
      }, speed);
    }
    
    showNextCard();
  }

  // ===== 12. МОДАЛЬНОЕ ОКНО =====
  function showModal() {
    const modalOverlay = document.createElement('div');
    modalOverlay.className = 'custom-modal-overlay';
    modalOverlay.innerHTML = `
      <div class="custom-modal">
        <div class="success-icon">✓</div>
        <h3>Спасибо за обращение!</h3>
        <p>Ваше обращение успешно отправлено!<br>Мы свяжемся с вами в ближайшее время.</p>
        <button class="modal-close-btn">Закрыть</button>
      </div>
    `;
    document.body.appendChild(modalOverlay);
    
    const closeBtn = modalOverlay.querySelector('.modal-close-btn');
    const closeModal = () => modalOverlay.remove();
    
    closeBtn.onclick = closeModal;
    modalOverlay.onclick = (e) => {
      if (e.target === modalOverlay) closeModal();
    };
  }

  // ===== 13. ЗАЩИТА ОТ XSS =====
  function escapeHtml(str) {
    if (!str) return '';
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
});