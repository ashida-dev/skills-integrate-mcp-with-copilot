document.addEventListener("DOMContentLoaded", () => {
  const activitiesList = document.getElementById("activities-list");
  const activitySelect = document.getElementById("activity");
  const signupForm = document.getElementById("signup-form");
  const messageDiv = document.getElementById("message");
  
  // Authentication elements
  const loginBtn = document.getElementById("login-btn");
  const userMenu = document.getElementById("user-menu");
  const userName = document.getElementById("user-name");
  const logoutBtn = document.getElementById("logout-btn");
  const loginModal = document.getElementById("login-modal");
  const loginForm = document.getElementById("login-form");
  const closeModal = document.getElementById("close-modal");
  const loginMessage = document.getElementById("login-message");
  const authRequiredMessage = document.getElementById("auth-required-message");
  const authRequiredSignup = document.getElementById("auth-required-signup");
  
  // Authentication state
  let currentUser = null;
  let authToken = localStorage.getItem('authToken');
  
  // Initialize authentication
  initAuth();

  // Authentication functions
  async function initAuth() {
    if (authToken) {
      try {
        const response = await fetch('/auth/me', {
          headers: {
            'Authorization': `Bearer ${authToken}`
          }
        });
        
        if (response.ok) {
          currentUser = await response.json();
          updateAuthUI();
        } else {
          // Invalid token
          localStorage.removeItem('authToken');
          authToken = null;
        }
      } catch (error) {
        console.error('Auth check failed:', error);
        localStorage.removeItem('authToken');
        authToken = null;
      }
    }
    
    updateAuthUI();
    setupAuthListeners();
  }
  
  function updateAuthUI() {
    if (currentUser) {
      // User is logged in
      loginBtn.classList.add('hidden');
      userMenu.classList.remove('hidden');
      userName.textContent = `Welcome, ${currentUser.name}`;
      authRequiredMessage.classList.add('hidden');
      authRequiredSignup.classList.add('hidden');
      signupForm.style.opacity = '1';
    } else {
      // User is not logged in
      loginBtn.classList.remove('hidden');
      userMenu.classList.add('hidden');
      authRequiredMessage.classList.remove('hidden');
      authRequiredSignup.classList.remove('hidden');
      signupForm.style.opacity = '0.5';
    }
  }
  
  function setupAuthListeners() {
    loginBtn.addEventListener('click', () => {
      loginModal.classList.remove('hidden');
      document.getElementById('username').focus();
    });
    
    closeModal.addEventListener('click', () => {
      loginModal.classList.add('hidden');
      clearLoginForm();
    });
    
    loginModal.addEventListener('click', (e) => {
      if (e.target === loginModal) {
        loginModal.classList.add('hidden');
        clearLoginForm();
      }
    });
    
    logoutBtn.addEventListener('click', logout);
    loginForm.addEventListener('submit', handleLogin);
  }
  
  function clearLoginForm() {
    document.getElementById('username').value = '';
    document.getElementById('password').value = '';
    loginMessage.classList.add('hidden');
  }
  
  async function handleLogin(event) {
    event.preventDefault();
    
    const username = document.getElementById('username').value;
    const password = document.getElementById('password').value;
    
    try {
      const response = await fetch('/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ username, password })
      });
      
      const result = await response.json();
      
      if (response.ok) {
        authToken = result.access_token;
        currentUser = result.user;
        localStorage.setItem('authToken', authToken);
        
        loginMessage.textContent = 'Login successful!';
        loginMessage.className = 'success';
        loginMessage.classList.remove('hidden');
        
        setTimeout(() => {
          loginModal.classList.add('hidden');
          clearLoginForm();
          updateAuthUI();
        }, 1000);
      } else {
        loginMessage.textContent = result.detail || 'Login failed';
        loginMessage.className = 'error';
        loginMessage.classList.remove('hidden');
      }
    } catch (error) {
      loginMessage.textContent = 'Login failed. Please try again.';
      loginMessage.className = 'error';
      loginMessage.classList.remove('hidden');
      console.error('Login error:', error);
    }
  }
  
  function logout() {
    authToken = null;
    currentUser = null;
    localStorage.removeItem('authToken');
    updateAuthUI();
    
    messageDiv.textContent = 'Logged out successfully';
    messageDiv.className = 'info';
    messageDiv.classList.remove('hidden');
    
    setTimeout(() => {
      messageDiv.classList.add('hidden');
    }, 3000);
  }
  // Function to fetch activities from API
  async function fetchActivities() {
    try {
      const response = await fetch("/activities");
      const activities = await response.json();

      // Clear loading message
      activitiesList.innerHTML = "";

      // Populate activities list
      Object.entries(activities).forEach(([name, details]) => {
        const activityCard = document.createElement("div");
        activityCard.className = "activity-card";

        const spotsLeft =
          details.max_participants - details.participants.length;

        // Create participants HTML with delete icons (only for authenticated users)
        const participantsHTML =
          details.participants.length > 0
            ? `<div class="participants-section">
              <h5>Participants:</h5>
              <ul class="participants-list">
                ${details.participants
                  .map(
                    (email) =>
                      `<li><span class="participant-email">${email}</span>${currentUser ? `<button class="delete-btn" data-activity="${name}" data-email="${email}">❌</button>` : ''}</li>`
                  )
                  .join("")}
              </ul>
            </div>`
            : `<p><em>No participants yet</em></p>`;

        activityCard.innerHTML = `
          <h4>${name}</h4>
          <p>${details.description}</p>
          <p><strong>Schedule:</strong> ${details.schedule}</p>
          <p><strong>Availability:</strong> ${spotsLeft} spots left</p>
          <div class="participants-container">
            ${participantsHTML}
          </div>
        `;

        activitiesList.appendChild(activityCard);

        // Add option to select dropdown
        const option = document.createElement("option");
        option.value = name;
        option.textContent = name;
        activitySelect.appendChild(option);
      });

      // Add event listeners to delete buttons (only if user is authenticated)
      if (currentUser) {
        document.querySelectorAll(".delete-btn").forEach((button) => {
          button.addEventListener("click", handleUnregister);
        });
      }
    } catch (error) {
      activitiesList.innerHTML =
        "<p>Failed to load activities. Please try again later.</p>";
      console.error("Error fetching activities:", error);
    }
  }

  // Handle unregister functionality
  async function handleUnregister(event) {
    // Check if user is authenticated
    if (!currentUser) {
      messageDiv.textContent = 'Please login as a teacher to unregister students.';
      messageDiv.className = 'error';
      messageDiv.classList.remove('hidden');
      
      setTimeout(() => {
        messageDiv.classList.add('hidden');
      }, 5000);
      return;
    }
    
    const button = event.target;
    const activity = button.getAttribute("data-activity");
    const email = button.getAttribute("data-email");

    try {
      const response = await fetch(
        `/activities/${encodeURIComponent(
          activity
        )}/unregister?email=${encodeURIComponent(email)}`,
        {
          method: "DELETE",
          headers: {
            'Authorization': `Bearer ${authToken}`
          }
        }
      );

      const result = await response.json();

      if (response.ok) {
        messageDiv.textContent = result.message;
        messageDiv.className = "success";

        // Refresh activities list to show updated participants
        fetchActivities();
      } else {
        messageDiv.textContent = result.detail || "An error occurred";
        messageDiv.className = "error";
      }

      messageDiv.classList.remove("hidden");

      // Hide message after 5 seconds
      setTimeout(() => {
        messageDiv.classList.add("hidden");
      }, 5000);
    } catch (error) {
      messageDiv.textContent = "Failed to unregister. Please try again.";
      messageDiv.className = "error";
      messageDiv.classList.remove("hidden");
      console.error("Error unregistering:", error);
    }
  }

  // Handle form submission
  signupForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    
    // Check if user is authenticated
    if (!currentUser) {
      messageDiv.textContent = 'Please login as a teacher to register students.';
      messageDiv.className = 'error';
      messageDiv.classList.remove('hidden');
      
      setTimeout(() => {
        messageDiv.classList.add('hidden');
      }, 5000);
      return;
    }

    const email = document.getElementById("email").value;
    const activity = document.getElementById("activity").value;

    try {
      const response = await fetch(
        `/activities/${encodeURIComponent(
          activity
        )}/signup?email=${encodeURIComponent(email)}`,
        {
          method: "POST",
          headers: {
            'Authorization': `Bearer ${authToken}`
          }
        }
      );

      const result = await response.json();

      if (response.ok) {
        messageDiv.textContent = result.message;
        messageDiv.className = "success";
        signupForm.reset();

        // Refresh activities list to show updated participants
        fetchActivities();
      } else {
        messageDiv.textContent = result.detail || "An error occurred";
        messageDiv.className = "error";
      }

      messageDiv.classList.remove("hidden");

      // Hide message after 5 seconds
      setTimeout(() => {
        messageDiv.classList.add("hidden");
      }, 5000);
    } catch (error) {
      messageDiv.textContent = "Failed to sign up. Please try again.";
      messageDiv.className = "error";
      messageDiv.classList.remove("hidden");
      console.error("Error signing up:", error);
    }
  });

  // Initialize app
  fetchActivities();
});
