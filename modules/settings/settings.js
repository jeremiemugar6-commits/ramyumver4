import { store } from '../../assets/js/store.js';
import { toast } from '../../assets/js/components/toast.js';
import { modal } from '../../assets/js/components/modal.js';

// --- RENDER FUNCTION ---
export async function renderSettings() {
    const container = document.getElementById('appContent');
    const user = store.getState().user;
    const userRole = store.getState().role;

    container.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:24px; flex-wrap:wrap; gap:16px;">
            <div>
                <h1 style="font-size:1.5rem; color:var(--text-primary); margin-bottom:4px;">System Settings</h1>
                <p style="color:var(--text-secondary);">Manage your profile, theme, and security preferences.</p>
            </div>
        </div>

        <div style="display:flex; gap:8px; margin-bottom:20px; border-bottom:1px solid var(--border-color); padding-bottom:12px;">
            <button class="settings-tab active" data-tab="general" style="padding:8px 16px; background:transparent; border:none; border-bottom:2px solid var(--primary-red); color:var(--primary-red); font-weight:500; cursor:pointer;">General</button>
            <button class="settings-tab" data-tab="profile" style="padding:8px 16px; background:transparent; border:none; color:var(--text-secondary); cursor:pointer;">Profile</button>
            <button class="settings-tab" data-tab="security" style="padding:8px 16px; background:transparent; border:none; color:var(--text-secondary); cursor:pointer;">Security</button>
        </div>

        <div id="settingsContent">
            ${renderGeneralTab(userRole)}
        </div>
    `;

    // Attach Tab Event Listeners
    document.querySelectorAll('.settings-tab').forEach(btn => {
        btn.addEventListener('click', async (e) => {
            document.querySelectorAll('.settings-tab').forEach(b => {
                b.style.borderBottom = 'none';
                b.style.color = 'var(--text-secondary)';
                b.classList.remove('active');
            });
            
            const target = e.target;
            target.style.borderBottom = '2px solid var(--primary-red)';
            target.style.color = 'var(--primary-red)';
            target.classList.add('active');

            const tab = target.dataset.tab;
            const contentContainer = document.getElementById('settingsContent');

            if (tab === 'general') {
                contentContainer.innerHTML = renderGeneralTab(userRole);
                attachGeneralEvents();
            } else if (tab === 'profile') {
                contentContainer.innerHTML = renderProfileTab(user);
                attachProfileEvents();
            } else if (tab === 'security') {
                contentContainer.innerHTML = renderSecurityTab();
                attachSecurityEvents();
            }
        });
    });

    // Initial attachment of events for General tab
    attachGeneralEvents();
}

// --- TAB RENDERERS ---

function renderGeneralTab(role) {
    const currentTheme = localStorage.getItem('theme') || 'light';
    return `
        <div class="card" style="padding:24px;">
            <h3 style="margin-bottom:16px;">Application Settings</h3>
            
            <div style="display:grid; gap:20px;">
                <div style="display:flex; justify-content:space-between; align-items:center; padding:16px; border:1px solid var(--border-color); border-radius:8px;">
                    <div>
                        <h4 style="font-size:1rem; margin-bottom:4px;">Dark Mode</h4>
                        <p style="color:var(--text-secondary); font-size:0.9rem;">Toggle the application theme between light and dark.</p>
                    </div>
                    <label style="position:relative; display:inline-block; width:50px; height:26px;">
                        <input type="checkbox" id="themeToggleSettings" ${currentTheme === 'dark' ? 'checked' : ''} style="opacity:0; width:0; height:0;">
                        <span style="position:absolute; cursor:pointer; top:0; left:0; right:0; bottom:0; background-color:${currentTheme === 'dark' ? '#B91C1C' : '#ccc'}; transition:.4s; border-radius:34px;"></span>
                        <span style="position:absolute; content:''; height:20px; width:20px; left:${currentTheme === 'dark' ? '26px' : '3px'}; bottom:3px; background-color:white; transition:.4s; border-radius:50%;"></span>
                    </label>
                </div>

                ${role === 'admin' ? `
                <div style="display:flex; justify-content:space-between; align-items:center; padding:16px; border:1px solid var(--border-color); border-radius:8px;">
                    <div>
                        <h4 style="font-size:1rem; margin-bottom:4px;">System Diagnostics</h4>
                        <p style="color:var(--text-secondary); font-size:0.9rem;">Check database status and reset seed data.</p>
                    </div>
                    <button id="resetDatabaseBtn" style="background:#EF4444; color:white; border:none; padding:8px 16px; border-radius:6px; cursor:pointer; font-weight:500;">Reset System</button>
                </div>` : ''}
            </div>
        </div>
    `;
}

function renderProfileTab(user) {
    return `
        <div class="card" style="padding:24px;">
            <h3 style="margin-bottom:16px;">Profile Information</h3>
            
            <div style="display:grid; gap:20px; max-width:500px;">
                <div style="display:flex; align-items:center; gap:20px;">
                    <div style="width:80px; height:80px; border-radius:50%; overflow:hidden; border:2px solid var(--border-color); background:#E5E7EB; display:flex; align-items:center; justify-content:center; position:relative;">
                        <img id="settingsProfilePreview" src="${user.profilePicture || ''}" style="width:100%; height:100%; object-fit:cover; ${user.profilePicture ? '' : 'display:none;'}">
                        <span id="settingsProfilePlaceholder" style="font-size:32px; color:#6B7280; ${user.profilePicture ? 'display:none;' : ''}">${user.name ? user.name.charAt(0).toUpperCase() : 'U'}</span>
                    </div>
                    <div>
                        <button id="changeProfilePicBtn" style="background:var(--bg-gray); border:1px solid var(--border-color); padding:8px 16px; border-radius:6px; cursor:pointer; font-weight:500;">Change Photo</button>
                        <input type="file" id="settingsImageInput" accept="image/*" style="display:none;">
                    </div>
                </div>

                <div>
                    <label style="display:block; font-weight:500; margin-bottom:4px;">Display Name</label>
                    <input type="text" id="settingsNameInput" value="${user.name || ''}" class="form-input" style="max-width:300px;">
                </div>

                <div>
                    <label style="display:block; font-weight:500; margin-bottom:4px;">Role</label>
                    <input type="text" value="${user.role || 'staff'}" class="form-input" disabled style="max-width:300px; background:var(--bg-gray);">
                </div>

                <button id="saveProfileBtn" style="margin-top:8px; background:#B91C1C; color:white; padding:10px 20px; border:none; border-radius:6px; cursor:pointer; font-weight:500; max-width:150px;">Save Changes</button>
            </div>
        </div>
    `;
}

function renderSecurityTab() {
    return `
        <div class="card" style="padding:24px;">
            <h3 style="margin-bottom:16px;">Security & Access</h3>
            
            <div style="display:grid; gap:20px; max-width:500px;">
                <div style="padding:16px; border:1px solid var(--border-color); border-radius:8px;">
                    <h4 style="font-size:1rem; margin-bottom:4px;">Session Information</h4>
                    <p style="color:var(--text-secondary); font-size:0.9rem;">Current session will expire after 30 minutes of inactivity.</p>
                </div>

                <div style="padding:16px; border:1px solid var(--border-color); border-radius:8px;">
                    <h4 style="font-size:1rem; margin-bottom:4px;">Account Actions</h4>
                    <div style="display:flex; gap:12px; margin-top:8px;">
                        <button id="changePasswordBtn" style="background:var(--bg-gray); border:1px solid var(--border-color); padding:8px 16px; border-radius:6px; cursor:pointer; font-weight:500;">Change Password</button>
                        <button id="logoutEverywhereBtn" style="background:#EF4444; color:white; border:none; padding:8px 16px; border-radius:6px; cursor:pointer; font-weight:500;">Logout Everywhere</button>
                    </div>
                </div>
            </div>
        </div>
    `;
}

// --- EVENT ATTACHMENT FUNCTIONS ---

function attachGeneralEvents() {
    // Theme Toggle
    const themeSwitch = document.getElementById('themeToggleSettings');
    if (themeSwitch) {
        themeSwitch.addEventListener('change', () => {
            const isChecked = themeSwitch.checked;
            const nextTheme = isChecked ? 'dark' : 'light';
            document.documentElement.setAttribute('data-theme', nextTheme);
            localStorage.setItem('theme', nextTheme);
            toast.show(`Theme switched to ${nextTheme}.`, 'info');
            
            // Update the slider styles manually to reflect immediate change
            const sliderSpan = themeSwitch.nextElementSibling;
            const circleSpan = sliderSpan.nextElementSibling;
            if(isChecked) {
                sliderSpan.style.backgroundColor = '#B91C1C';
                circleSpan.style.left = '26px';
            } else {
                sliderSpan.style.backgroundColor = '#ccc';
                circleSpan.style.left = '3px';
            }
        });
    }

    // Reset Database (Admin Only)
    const resetBtn = document.getElementById('resetDatabaseBtn');
    if (resetBtn) {
        resetBtn.addEventListener('click', () => {
            if (confirm("Are you sure you want to reset the database to its initial seed state? ALL current data will be lost!")) {
                localStorage.removeItem('ramYumDB');
                localStorage.removeItem('ramYumSession');
                toast.show('Database reset. Redirecting to login...', 'info');
                setTimeout(() => {
                    window.location.href = 'index.html';
                }, 1000);
            }
        });
    }
}

function attachProfileEvents() {
    const user = store.getState().user;
    if (!user) return;

    // Change Picture button triggers file input
    const changePicBtn = document.getElementById('changeProfilePicBtn');
    const fileInput = document.getElementById('settingsImageInput');
    
    if (changePicBtn && fileInput) {
        changePicBtn.addEventListener('click', () => fileInput.click());
        
        fileInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
                const reader = new FileReader();
                reader.onload = (ev) => {
                    const preview = document.getElementById('settingsProfilePreview');
                    const placeholder = document.getElementById('settingsProfilePlaceholder');
                    if(preview && placeholder) {
                        preview.src = ev.target.result;
                        preview.style.display = 'block';
                        placeholder.style.display = 'none';
                    }
                };
                reader.readAsDataURL(file);
            }
        });
    }

    // Save Profile
    const saveBtn = document.getElementById('saveProfileBtn');
    if (saveBtn) {
        saveBtn.addEventListener('click', async () => {
            const newName = document.getElementById('settingsNameInput').value.trim();
            const previewImg = document.getElementById('settingsProfilePreview');
            let newImage = user.profilePicture || '';

            // If the user changed the image, it's already in the preview src
            if (previewImg.src && previewImg.src.startsWith('data:image')) {
                newImage = previewImg.src;
            }

            if (!newName) {
                toast.show('Name cannot be empty.', 'error');
                return;
            }

            // Update Database
            const db = JSON.parse(localStorage.getItem('ramYumDB'));
            const userIndex = db.users.findIndex(u => u.id === user.id);
            if (userIndex !== -1) {
                db.users[userIndex].name = newName;
                db.users[userIndex].profilePicture = newImage;
                localStorage.setItem('ramYumDB', JSON.stringify(db));

                // Update Store globally
                store.dispatch({ 
                    user: { ...user, name: newName, profilePicture: newImage } 
                });

                toast.show('Profile updated successfully!', 'success');
            }
        });
    }
}

function attachSecurityEvents() {
    // Change Password
    const changePassBtn = document.getElementById('changePasswordBtn');
    if (changePassBtn) {
        changePassBtn.addEventListener('click', () => {
            const formHTML = `
                <form id="changePassForm" style="display:grid; gap:16px;">
                    <div>
                        <label style="display:block; font-weight:500; margin-bottom:4px;">New Password *</label>
                        <input type="password" id="newPassInput" class="form-input" required>
                    </div>
                    <div>
                        <label style="display:block; font-weight:500; margin-bottom:4px;">Confirm New Password *</label>
                        <input type="password" id="confirmPassInput" class="form-input" required>
                    </div>
                </form>
            `;

            modal.open('Change Password', formHTML, {
                confirmText: 'Update Password',
                onConfirm: async () => {
                    const newPass = document.getElementById('newPassInput').value.trim();
                    const confirmPass = document.getElementById('confirmPassInput').value.trim();

                    if (newPass.length < 8) {
                        toast.show('Password must be at least 8 characters.', 'error');
                        return;
                    }
                    if (newPass !== confirmPass) {
                        toast.show('Passwords do not match.', 'error');
                        return;
                    }

                    // Update Database
                    const user = store.getState().user;
                    const db = JSON.parse(localStorage.getItem('ramYumDB'));
                    const userIndex = db.users.findIndex(u => u.id === user.id);
                    if (userIndex !== -1) {
                        db.users[userIndex].password = btoa(newPass);
                        localStorage.setItem('ramYumDB', JSON.stringify(db));
                        toast.show('Password updated successfully! Please log in again.', 'success');
                        modal.close();
                        setTimeout(() => {
                            localStorage.removeItem('ramYumSession');
                            window.location.href = 'index.html';
                        }, 1500);
                    }
                }
            });
        });
    }

    // Logout Everywhere
    const logoutEverywhereBtn = document.getElementById('logoutEverywhereBtn');
    if (logoutEverywhereBtn) {
        logoutEverywhereBtn.addEventListener('click', () => {
            if (confirm("This will log you out from all devices. Continue?")) {
                localStorage.removeItem('ramYumSession');
                store.dispatch({ isAuthenticated: false, user: null, role: null });
                toast.show('Logged out from everywhere.', 'info');
                setTimeout(() => window.location.href = 'index.html', 500);
            }
        });
    }
}