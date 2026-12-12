const SUPABASE_URL = "https://ocvpovmxiwerpmliljuh.supabase.co";
const SUPABASE_KEY = "sb_publishable_9FpEJDLCtZ0WBGWKI4Qqjg_degXPF4t";
const BUCKET = "universe-media";

const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

let currentUser = null;
let currentProfile = null;
let counterInterval = null;

const $ = selector => document.querySelector(selector);

// ======================================
// HELPERS
// ======================================

function createElement(tag, className = "", text = "") {
    const element = document.createElement(tag);

    if (className) element.className = className;
    if (text !== undefined && text !== null) {
        element.textContent = text;
    }

    return element;
}

function canManage() {
    return Boolean(
        currentProfile &&
        (
            currentProfile.role === "owner" ||
            (currentProfile.role === "member" && currentProfile.admin_enabled)
        )
    );
}

function showFeedback(element, message, isError = false) {
    if (!element) return;

    element.textContent = message;
    element.style.color = isError ? "#ff7777" : "#A8D5B5";
}

function getFileExtension(file) {
    return file.name.split(".").pop().toLowerCase()
        .replace(/[^a-z0-9]/g, "") || "bin";
}

function makeStoragePath(folder, file) {
    return `${folder}/${currentUser.email.toLowerCase()}/${crypto.randomUUID()}.${getFileExtension(file)}`;
}

function makeDailyStoragePath(day, file) {
    return `daily/${currentUser.email.toLowerCase()}/${day}/${crypto.randomUUID()}.${getFileExtension(file)}`;
}

async function getMediaUrl(path) {
    const { data, error } = await db.storage
        .from(BUCKET)
        .createSignedUrl(path, 3600);

    if (error) {
        console.error("Signed URL error:", error);
        return null;
    }

    return data?.signedUrl || null;
}

function createFeedback() {
    return createElement("p", "form-feedback");
}

function styleFormElement(element) {
    Object.assign(element.style, {
        display: "block",
        width: "100%",
        margin: "14px 0",
        padding: "13px",
        borderRadius: "9px",
        border: "1px solid rgba(242,138,184,.3)",
        background: "#100d15",
        color: "#fff",
        font: "inherit"
    });
}

function formatDay(day) {
    return new Date(`${day}T12:00:00`).toLocaleDateString("ar-EG", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric"
    });
}

// ======================================
// LOGIN SCREEN
// ======================================

const gate = document.createElement("div");
gate.id = "universe-auth";

Object.assign(gate.style, {
    position: "fixed",
    inset: "0",
    zIndex: "999999",
    background: "#09070d",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "20px"
});

const loginCard = document.createElement("div");

Object.assign(loginCard.style, {
    width: "100%",
    maxWidth: "400px",
    padding: "40px 25px",
    textAlign: "center",
    color: "#fff",
    background: "#09070d",
    border: "1px solid #F28AB8",
    borderRadius: "16px",
    fontFamily: "Arial, sans-serif"
});

const loginHeading = createElement("h2", "", "OUR LOVE UNIVERSE");
loginHeading.style.color = "#F28AB8";

const loginStatus = createElement("p", "", "عالمنا الخاص ❤️");
loginStatus.style.margin = "18px 0";

const loginButton = createElement("button", "", "Continue with Google");

Object.assign(loginButton.style, {
    background: "#F28AB8",
    color: "#09070d",
    border: "none",
    padding: "14px 24px",
    borderRadius: "8px",
    cursor: "pointer",
    fontWeight: "bold",
    fontSize: "15px"
});

loginCard.append(loginHeading, loginStatus, loginButton);
gate.appendChild(loginCard);

document.body.style.visibility = "hidden";
document.body.style.background = "#09070d";
document.body.appendChild(gate);

// ======================================
// GOOGLE LOGIN
// ======================================

loginButton.addEventListener("click", async () => {
    loginButton.disabled = true;
    loginStatus.textContent = "جاري فتح تسجيل الدخول...";

    const { error } = await db.auth.signInWithOAuth({
        provider: "google",
        options: {
           redirectTo: window.location.origin + "/our-love-universe-/"
        }
    });

    if (error) {
        loginStatus.textContent = "حصل خطأ: " + error.message;
        loginStatus.style.color = "#ff7777";
        loginButton.disabled = false;
    }
});

async function checkUser() {
    try {
        const { data, error } = await db.auth.getSession();
        if (error) throw error;

        const user = data.session?.user;

        if (!user) {
            document.body.style.visibility = "visible";
            return;
        }

        const email = user.email?.toLowerCase();

        const { data: profile, error: profileError } = await db
            .from("allowed_users")
            .select("email, role, admin_enabled")
            .eq("email", email)
            .maybeSingle();

        if (profileError) throw profileError;

        if (!profile) {
            await db.auth.signOut();
            loginStatus.textContent = "هذا الحساب غير مسموح له بالدخول.";
            loginStatus.style.color = "#ff7777";
            document.body.style.visibility = "visible";
            return;
        }

        currentUser = user;
        currentProfile = profile;

        gate.remove();
        document.body.style.visibility = "visible";

        addLogoutButton();
        initializeWebsite();

    } catch (error) {
        console.error(error);
        loginStatus.textContent = "تعذر الاتصال: " + error.message;
        loginStatus.style.color = "#ff7777";
        document.body.style.visibility = "visible";
    }
}

function addLogoutButton() {
    const button = createElement("button", "", "Logout");
    button.id = "universe-logout";

    Object.assign(button.style, {
        position: "fixed",
        top: "15px",
        right: "15px",
        zIndex: "99999",
        background: "#09070d",
        color: "#F28AB8",
        border: "1px solid #F28AB8",
        padding: "9px 15px",
        borderRadius: "8px",
        cursor: "pointer"
    });

    button.addEventListener("click", async () => {
        button.disabled = true;

        const { error } = await db.auth.signOut();

        if (error) {
            console.error(error);
            button.disabled = false;
            alert("تعذر تسجيل الخروج: " + error.message);
            return;
        }

        window.location.reload();
    });

    document.body.appendChild(button);
}

// ======================================
// WEBSITE START
// ======================================

function initializeWebsite() {
    const welcome = $("#welcome-screen");
    const app = $("#universe-app");
    const enterButton = $("#enter-universe");

    if (app) app.style.display = "none";
    if (welcome) welcome.style.display = "flex";

    if (enterButton) {
        enterButton.addEventListener("click", () => {
            if (welcome) welcome.style.display = "none";
            if (app) app.style.display = "block";

            openPage("home");
            startCounter();
            loadWebsiteContent();
        }, { once: true });
    }

    setupNavigation();
    setupControlRoom();
}

// ======================================
// PAGE NAVIGATION
// ======================================

function openPage(pageName) {
    if (pageName === "control" && !canManage()) return;

    document.querySelectorAll(".page").forEach(page => {
        page.classList.remove("active");
    });

    const target = $(`#page-${pageName}`);
    if (!target) return;

    target.classList.add("active");

    document.querySelectorAll("[data-page]").forEach(button => {
        button.classList.toggle(
            "active",
            button.dataset.page === pageName
        );
    });

    const menu = $("#main-navigation");
    if (menu) menu.classList.remove("open");

    window.scrollTo({ top: 0, behavior: "smooth" });

    if (pageName === "story") loadStoryArchive();
    if (pageName === "moments") loadSpecialMoments();
    if (pageName === "songs") loadSongs();
}

function setupNavigation() {
    document.querySelectorAll("[data-page]").forEach(button => {
        button.addEventListener("click", event => {
            if (button.tagName === "A") event.preventDefault();
            openPage(button.dataset.page);
        });
    });

    const menuButton = $("#menu-toggle");
    const menu = $("#main-navigation");

    if (menuButton && menu) {
        menuButton.addEventListener("click", () => {
            menu.classList.toggle("open");
        });
    }

    if (!canManage()) {
        const controlNav = $("#control-nav");
        const controlCard = $("#home-control-card");

        if (controlNav) controlNav.style.display = "none";
        if (controlCard) controlCard.style.display = "none";
    }
}

// ======================================
// COUNTER
// ======================================

function startCounter() {
    const startDate = new Date("2026-11-23T22:30:00+02:00");

    function updateCounter() {
        let difference = Date.now() - startDate.getTime();

        if (difference < 0) difference = 0;

        const values = {
            "#counter-days": Math.floor(difference / 86400000),
            "#counter-hours": Math.floor((difference % 86400000) / 3600000),
            "#counter-minutes": Math.floor((difference % 3600000) / 60000),
            "#counter-seconds": Math.floor((difference % 60000) / 1000)
        };

        for (const [selector, value] of Object.entries(values)) {
            const element = $(selector);
            if (element) element.textContent = value;
        }
    }

    updateCounter();

    if (counterInterval) clearInterval(counterInterval);
    counterInterval = setInterval(updateCounter, 1000);
}

// ======================================
// LOAD WEBSITE CONTENT
// ======================================

async function loadWebsiteContent() {
    await Promise.allSettled([
        loadSongs(),
        loadSpecialMoments(),
        loadStoryArchive()
    ]);
}

// ======================================
// SONGS
// ======================================

async function loadSongs() {
    const container = $("#songs-container");
    if (!container) return;

    container.replaceChildren();

    const { data: songs, error } = await db
        .from("songs")
        .select("*")
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: true });

    if (error) {
        console.error(error);
        container.appendChild(
            createElement("div", "empty-state", "تعذر تحميل الأغاني.")
        );
        return;
    }

    if (!songs?.length) {
        container.appendChild(
            createElement("div", "empty-state", "لسه مفيش أغاني هنا ❤️")
        );
        return;
    }

    for (const song of songs) {
        const songCard = createElement("article", "song-card");

        songCard.appendChild(createElement("h3", "", song.title));
        songCard.appendChild(
            createElement("p", "", song.message_text || "")
        );

        const url = await getMediaUrl(song.storage_path);

        if (url) {
            const audio = document.createElement("audio");
            audio.controls = true;
            audio.preload = "none";
            audio.src = url;
            songCard.appendChild(audio);
        }

        container.appendChild(songCard);
    }
}

// ======================================
// SONG MANAGEMENT
// ======================================

async function renderSongManager(area) {
    area.replaceChildren();

    area.appendChild(
        createElement("h3", "control-section-title", "إدارة الأغاني")
    );

    const feedback = createFeedback();
    const list = createElement("div", "management-list");

    area.append(feedback, list);

    const { data: songs, error } = await db
        .from("songs")
        .select("id, title, storage_path")
        .order("created_at", { ascending: true });

    if (error) {
        showFeedback(feedback, "تعذر تحميل الأغاني: " + error.message, true);
        return;
    }

    if (!songs?.length) {
        list.appendChild(
            createElement("p", "empty-state", "مفيش أغاني علشان تتم إدارتها.")
        );
        return;
    }

    for (const song of songs) {
        const row = createElement("div", "management-item");
        const title = createElement("span", "", song.title);
        const deleteButton = createElement(
            "button",
            "delete-song-button",
            "حذف الأغنية"
        );

        deleteButton.type = "button";

        deleteButton.addEventListener("click", async () => {
            if (!confirm(`متأكد إنك عاوز تحذف أغنية "${song.title}"؟`)) {
                return;
            }

            deleteButton.disabled = true;
            deleteButton.textContent = "جاري الحذف...";

            const { error: deleteError } = await db
                .from("songs")
                .delete()
                .eq("id", song.id);

            if (deleteError) {
                console.error(deleteError);
                showFeedback(feedback, "فشل حذف الأغنية: " + deleteError.message, true);
                deleteButton.disabled = false;
                deleteButton.textContent = "حذف الأغنية";
                return;
            }

            const { error: storageError } = await db.storage
                .from(BUCKET)
                .remove([song.storage_path]);

            if (storageError) {
                console.error("Storage cleanup error:", storageError);
                showFeedback(
                    feedback,
                    "اتحذفت الأغنية من الموقع، لكن ملفها الصوتي لم يُحذف من التخزين.",
                    true
                );
            } else {
                showFeedback(feedback, "تم حذف الأغنية وملفها الصوتي.");
            }

            await loadSongs();
            await renderSongManager(area);
        });

        row.append(title, deleteButton);
        list.appendChild(row);
    }
}

// ======================================
// SPECIAL MOMENTS
// ======================================

async function loadSpecialMoments() {
    const container = $("#moments-container");
    if (!container) return;

    container.replaceChildren();

    const { data: moments, error } = await db
        .from("special_moments")
        .select("*")
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: true });

    if (error) {
        console.error(error);
        container.appendChild(
            createElement("div", "empty-state", "تعذر تحميل الذكريات.")
        );
        return;
    }

    if (!moments?.length) {
        container.appendChild(
            createElement("div", "empty-state", "ذكرياتنا المميزة هتكون هنا ❤️")
        );
        return;
    }

    for (const moment of moments) {
        const momentCard = createElement("article", "moment-card");

        momentCard.appendChild(createElement("h3", "", moment.title));

        if (moment.description) {
            momentCard.appendChild(
                createElement("p", "", moment.description)
            );
        }

        const { data: media, error: mediaError } = await db
            .from("special_moment_media")
            .select("*")
            .eq("moment_id", moment.id)
            .order("sort_order", { ascending: true });

        if (mediaError) console.error(mediaError);

        for (const item of media || []) {
            const url = await getMediaUrl(item.storage_path);
            if (!url) continue;

            if (item.media_type === "photo") {
                const image = document.createElement("img");
                image.src = url;
                image.alt = moment.title;
                image.className = "memory-image";
                image.loading = "lazy";
                momentCard.appendChild(image);
            }

            if (item.media_type === "audio") {
                const audio = document.createElement("audio");
                audio.controls = true;
                audio.preload = "none";
                audio.src = url;
                momentCard.appendChild(audio);
            }
        }

        if (canManage()) {
            const deleteButton = createElement(
                "button",
                "delete-moment-button",
                "حذف الذكرى"
            );

            deleteButton.type = "button";

            deleteButton.addEventListener("click", async () => {
                await deleteSpecialMoment(moment, deleteButton);
            });

            momentCard.appendChild(deleteButton);
        }

        container.appendChild(momentCard);
    }
}

async function deleteSpecialMoment(moment, button) {
    if (!confirm(`متأكد إنك عاوز تحذف "${moment.title}" بكل محتوياتها؟`)) {
        return;
    }

    button.disabled = true;
    button.textContent = "جاري الحذف...";

    try {
        const { data: media, error: mediaError } = await db
            .from("special_moment_media")
            .select("id, storage_path")
            .eq("moment_id", moment.id);

        if (mediaError) throw mediaError;

        const mediaIds = (media || []).map(item => item.id);
        const paths = (media || []).map(item => item.storage_path);

        if (mediaIds.length) {
            const { error: rowsError } = await db
                .from("special_moment_media")
                .delete()
                .in("id", mediaIds);

            if (rowsError) throw rowsError;
        }

        const { error: momentError } = await db
            .from("special_moments")
            .delete()
            .eq("id", moment.id);

        if (momentError) throw momentError;

        if (paths.length) {
            const { error: storageError } = await db.storage
                .from(BUCKET)
                .remove(paths);

            if (storageError) {
                console.error("Moment storage cleanup error:", storageError);
                alert("اتحذفت الذكرى، لكن بعض الملفات فضلت في التخزين.");
            }
        }

        await loadSpecialMoments();

    } catch (error) {
        console.error(error);
        alert("فشل حذف الذكرى: " + error.message);
        button.disabled = false;
        button.textContent = "حذف الذكرى";
    }
}

// ======================================
// OUR STORY ARCHIVE
// ======================================

async function loadStoryArchive() {
    const container = $("#story-archive");
    if (!container) return;

    container.replaceChildren();

    const { data: memories, error } = await db
        .from("memory_items")
        .select("*")
        .eq("is_published", true)
        .order("day_date", { ascending: false })
        .order("slot_number", { ascending: true });

    if (error) {
        console.error(error);
        container.appendChild(
            createElement("div", "empty-state", "تعذر تحميل حكايتنا.")
        );
        return;
    }

    if (!memories?.length) {
        container.appendChild(
            createElement("div", "empty-state", "حكايتنا لسه بتتكتب ❤️")
        );
        return;
    }

    const grouped = {};

    for (const memory of memories) {
        const day = memory.day_date;
        const monthKey = day.slice(0, 7);
        const date = new Date(`${day}T12:00:00`);
        const firstDay = new Date(`${monthKey}-01T12:00:00`);

        // Monday-first calendar weeks.
        const mondayOffset = (firstDay.getDay() + 6) % 7;
        const weekNumber = Math.floor(
            (date.getDate() + mondayOffset - 1) / 7
        ) + 1;

        grouped[monthKey] ??= {};
        grouped[monthKey][weekNumber] ??= {};
        grouped[monthKey][weekNumber][day] ??= [];

        grouped[monthKey][weekNumber][day].push(memory);
    }

    const weekNames = [
        "الأول",
        "الثاني",
        "الثالث",
        "الرابع",
        "الخامس",
        "السادس"
    ];

    function makeFolderButton(label) {
        const button = createElement("button", "story-folder-button");
        const text = createElement("span", "", label);
        const arrow = createElement("span", "folder-arrow", "⌄");

        button.type = "button";
        button.setAttribute("aria-expanded", "false");
        button.append(text, arrow);

        return button;
    }

    function connectFolder(button, content) {
        content.hidden = true;

        button.addEventListener("click", () => {
            content.hidden = !content.hidden;
            button.setAttribute(
                "aria-expanded",
                String(!content.hidden)
            );
        });
    }

    const months = Object.keys(grouped).sort().reverse();

    for (const month of months) {
        const monthDate = new Date(`${month}-01T12:00:00`);
        const monthLabel = monthDate.toLocaleDateString("ar-EG", {
            month: "long",
            year: "numeric"
        });

        const monthFolder = createElement("section", "story-month");
        const monthButton = makeFolderButton(`📁 ${monthLabel}`);
        const monthContent = createElement("div", "story-month-content");

        connectFolder(monthButton, monthContent);
        monthFolder.append(monthButton, monthContent);

        const weeks = Object.keys(grouped[month])
            .map(Number)
            .sort((a, b) => b - a);

        for (const weekNumber of weeks) {
            const weekFolder = createElement("div", "story-week");
            const weekLabel = `📂 الأسبوع ${weekNames[weekNumber - 1] || weekNumber}`;
            const weekButton = makeFolderButton(weekLabel);
            const weekContent = createElement("div", "story-week-content");

            connectFolder(weekButton, weekContent);
            weekFolder.append(weekButton, weekContent);

            const days = Object.keys(grouped[month][weekNumber])
                .sort()
                .reverse();

            for (const day of days) {
                const dayFolder = createElement("div", "story-day");
                const dayButton = makeFolderButton(`📅 ${formatDay(day)}`);
                const dayContent = createElement("div", "story-day-content");

                connectFolder(dayButton, dayContent);

                let loaded = false;
                let loading = false;

                dayButton.addEventListener("click", async () => {
                    if (dayContent.hidden || loaded || loading) return;

                    loading = true;
                    dayContent.replaceChildren(
                        createElement("p", "form-feedback", "جاري تحميل الذكريات...")
                    );

                    const items = grouped[month][weekNumber][day];

                    for (const item of items) {
                        const itemCard = createElement("article", "story-memory-item");

                        if (item.item_type === "message" && item.message_text) {
                            itemCard.appendChild(
                                createElement("p", "", item.message_text)
                            );
                        }

                        if (item.storage_path) {
                            const url = await getMediaUrl(item.storage_path);

                            if (url && item.item_type === "photo") {
                                const image = document.createElement("img");
                                image.src = url;
                                image.alt = "Our memory";
                                image.className = "memory-image";
                                image.loading = "lazy";
                                itemCard.appendChild(image);
                            }

                            if (url && item.item_type === "audio") {
                                const audio = document.createElement("audio");
                                audio.controls = true;
                                audio.preload = "none";
                                audio.src = url;
                                itemCard.appendChild(audio);
                            }
                        }

                        const isAuthor =
                            item.author_email?.toLowerCase() ===
                            currentUser.email.toLowerCase();

                        if (canManage() || isAuthor) {
                            const deleteButton = createElement(
                                "button",
                                "story-delete-button",
                                "حذف الذكرى"
                            );

                            deleteButton.type = "button";

                            deleteButton.addEventListener("click", async () => {
                                await deleteStoryMemory(item, deleteButton);
                            });

                            itemCard.appendChild(deleteButton);
                        }

                        if (itemCard.children.length) {
                            dayContent.appendChild(itemCard);
                        }
                    }

                    if (!dayContent.children.length) {
                        dayContent.appendChild(
                            createElement("p", "", "لا يوجد محتوى متاح في هذا اليوم.")
                        );
                    }

                    loaded = true;
                    loading = false;
                });

                dayFolder.append(dayButton, dayContent);
                weekContent.appendChild(dayFolder);
            }

            monthContent.appendChild(weekFolder);
        }

        container.appendChild(monthFolder);
    }
}

async function deleteStoryMemory(item, button) {
    if (!confirm("متأكد إنك عاوز تحذف الذكرى دي؟")) return;

    button.disabled = true;
    button.textContent = "جاري الحذف...";

    try {
        const { error: deleteError } = await db
            .from("memory_items")
            .delete()
            .eq("id", item.id);

        if (deleteError) throw deleteError;

        if (item.storage_path) {
            const { error: storageError } = await db.storage
                .from(BUCKET)
                .remove([item.storage_path]);

            if (storageError) {
                console.error("Story storage cleanup error:", storageError);
                alert("اتحذفت الذكرى من الأرشيف، لكن ملفها ما زال في التخزين.");
            }
        }

        await loadStoryArchive();

    } catch (error) {
        console.error(error);
        alert("فشل حذف الذكرى: " + error.message);
        button.disabled = false;
        button.textContent = "حذف الذكرى";
    }
}

// ======================================
// CONTROL ROOM
// ======================================

function setupControlRoom() {
    const content = $("#control-content");
    if (!content || !canManage()) return;

    content.replaceChildren();

    const title = createElement("h3", "", "Welcome to Control Room");
    title.style.color = "#F28AB8";

    const description = createElement(
        "p",
        "",
        "Manage the songs, special moments and daily memories of our universe."
    );

    const actions = createElement("div", "control-actions");
    const formArea = createElement("div", "control-form-area");

    const songButton = createElement("button", "control-button", "إضافة أغنية");
    const manageSongsButton = createElement("button", "control-button", "إدارة الأغاني");
    const momentButton = createElement("button", "control-button", "إضافة ذكرى مميزة");
    const manageMomentsButton = createElement("button", "control-button", "إدارة الذكريات المميزة");
    const storyButton = createElement("button", "control-button", "إضافة ذكريات Our Story");

    actions.append(
        songButton,
        manageSongsButton,
        momentButton,
        manageMomentsButton,
        storyButton
    );

    content.append(title, description, actions, formArea);

    songButton.addEventListener("click", () => renderSongForm(formArea));
    manageSongsButton.addEventListener("click", () => renderSongManager(formArea));
    momentButton.addEventListener("click", () => renderMomentForm(formArea));
    manageMomentsButton.addEventListener("click", () => renderMomentManager(formArea));
    storyButton.addEventListener("click", () => renderStoryForm(formArea));
}

// ======================================
// ADD SONG FORM
// ======================================

function renderSongForm(area) {
    area.replaceChildren();

    const form = document.createElement("form");
    form.className = "control-panel";

    const title = createElement("h3", "control-section-title", "إضافة أغنية");

    const titleInput = document.createElement("input");
    titleInput.type = "text";
    titleInput.placeholder = "اسم الأغنية";
    titleInput.required = true;

    const messageInput = document.createElement("textarea");
    messageInput.placeholder = "الرسالة المرتبطة بالأغنية";
    messageInput.required = true;

    const audioInput = document.createElement("input");
    audioInput.type = "file";
    audioInput.accept = "audio/*";
    audioInput.required = true;

    const submit = createElement("button", "control-button", "حفظ الأغنية");
    submit.type = "submit";

    const feedback = createFeedback();

    [titleInput, messageInput, audioInput].forEach(styleFormElement);
    form.append(title, titleInput, messageInput, audioInput, submit, feedback);
    area.appendChild(form);

    form.addEventListener("submit", async event => {
        event.preventDefault();

        const file = audioInput.files[0];
        if (!file) return;

        submit.disabled = true;
        showFeedback(feedback, "جاري رفع الأغنية...");

        const path = makeStoragePath("songs", file);
        let uploaded = false;

        try {
            const { error: uploadError } = await db.storage
                .from(BUCKET)
                .upload(path, file);

            if (uploadError) throw uploadError;
            uploaded = true;

            const { error: insertError } = await db
                .from("songs")
                .insert({
                    title: titleInput.value.trim(),
                    message_text: messageInput.value.trim(),
                    storage_path: path,
                    created_by: currentUser.email.toLowerCase()
                });

            if (insertError) throw insertError;

            showFeedback(feedback, "اتضافت الأغنية بنجاح ❤️");
            form.reset();
            await loadSongs();

        } catch (error) {
            console.error(error);

            if (uploaded) {
                await db.storage.from(BUCKET).remove([path]);
            }

            showFeedback(feedback, "حصل خطأ: " + error.message, true);

        } finally {
            submit.disabled = false;
        }
    });
}

// ======================================
// ADD SPECIAL MOMENT FORM
// ======================================

function renderMomentForm(area) {
    area.replaceChildren();

    const form = document.createElement("form");
    form.className = "control-panel";

    const title = createElement("h3", "control-section-title", "إضافة ذكرى مميزة");

    const titleInput = document.createElement("input");
    titleInput.type = "text";
    titleInput.placeholder = "عنوان الذكرى";
    titleInput.required = true;

    const descriptionInput = document.createElement("textarea");
    descriptionInput.placeholder = "وصف الذكرى";

    const mediaInput = document.createElement("input");
    mediaInput.type = "file";
    mediaInput.accept = "image/*,audio/*";
    mediaInput.multiple = true;

    const submit = createElement("button", "control-button", "حفظ الذكرى");
    submit.type = "submit";

    const feedback = createFeedback();

    [titleInput, descriptionInput, mediaInput].forEach(styleFormElement);
    form.append(title, titleInput, descriptionInput, mediaInput, submit, feedback);
    area.appendChild(form);

    form.addEventListener("submit", async event => {
        event.preventDefault();

        submit.disabled = true;
        showFeedback(feedback, "جاري حفظ الذكرى...");

        let momentId = null;
        const uploadedPaths = [];

        try {
            const { data: moment, error: momentError } = await db
                .from("special_moments")
                .insert({
                    title: titleInput.value.trim(),
                    description: descriptionInput.value.trim(),
                    created_by: currentUser.email.toLowerCase()
                })
                .select()
                .single();

            if (momentError) throw momentError;
            momentId = moment.id;

            const files = Array.from(mediaInput.files || []);

            for (let index = 0; index < files.length; index++) {
                const file = files[index];
                const isImage = file.type.startsWith("image/");
                const isAudio = file.type.startsWith("audio/");

                if (!isImage && !isAudio) continue;

                const path = makeStoragePath("moments", file);

                const { error: uploadError } = await db.storage
                    .from(BUCKET)
                    .upload(path, file);

                if (uploadError) throw uploadError;

                uploadedPaths.push(path);

                const { error: mediaError } = await db
                    .from("special_moment_media")
                    .insert({
                        moment_id: momentId,
                        media_type: isImage ? "photo" : "audio",
                        storage_path: path,
                        sort_order: index
                    });

                if (mediaError) throw mediaError;
            }

            showFeedback(feedback, "اتضافت الذكرى بنجاح ❤️");
            form.reset();
            await loadSpecialMoments();

        } catch (error) {
            console.error(error);

            if (momentId) {
                await db.from("special_moment_media")
                    .delete()
                    .eq("moment_id", momentId);

                await db.from("special_moments")
                    .delete()
                    .eq("id", momentId);
            }

            if (uploadedPaths.length) {
                await db.storage.from(BUCKET).remove(uploadedPaths);
            }

            showFeedback(feedback, "حصل خطأ: " + error.message, true);

        } finally {
            submit.disabled = false;
        }
    });
}

// ======================================
// MANAGE SPECIAL MOMENTS
// ======================================

async function renderMomentManager(area) {
    area.replaceChildren();

    area.appendChild(
        createElement("h3", "control-section-title", "إدارة الذكريات المميزة")
    );

    const feedback = createFeedback();
    const list = createElement("div", "management-list");

    area.append(feedback, list);

    const { data: moments, error } = await db
        .from("special_moments")
        .select("id, title")
        .order("created_at", { ascending: false });

    if (error) {
        showFeedback(feedback, "تعذر تحميل الذكريات: " + error.message, true);
        return;
    }

    if (!moments?.length) {
        list.appendChild(
            createElement("p", "empty-state", "مفيش ذكريات مميزة.")
        );
        return;
    }

    for (const moment of moments) {
        const row = createElement("div", "management-item");
        const title = createElement("span", "", moment.title);
        const deleteButton = createElement(
            "button",
            "delete-moment-button",
            "حذف"
        );

        deleteButton.addEventListener("click", async () => {
            await deleteMomentFromManager(moment, area);
        });

        row.append(title, deleteButton);
        list.appendChild(row);
    }
}

async function deleteMomentFromManager(moment, area) {
    if (!confirm(`حذف "${moment.title}" وكل الصور والفويسات المرتبطة بيها؟`)) {
        return;
    }

    try {
        const { data: media, error: mediaError } = await db
            .from("special_moment_media")
            .select("id, storage_path")
            .eq("moment_id", moment.id);

        if (mediaError) throw mediaError;

        const ids = (media || []).map(item => item.id);
        const paths = (media || []).map(item => item.storage_path);

        if (ids.length) {
            const { error } = await db
                .from("special_moment_media")
                .delete()
                .in("id", ids);

            if (error) throw error;
        }

        const { error: momentError } = await db
            .from("special_moments")
            .delete()
            .eq("id", moment.id);

        if (momentError) throw momentError;

        if (paths.length) {
            const { error: storageError } = await db.storage
                .from(BUCKET)
                .remove(paths);

            if (storageError) {
                console.error(storageError);
                alert("اتحذفت الذكرى، لكن بعض ملفاتها ما زالت في التخزين.");
            }
        }

        await loadSpecialMoments();
        await renderMomentManager(area);

    } catch (error) {
        console.error(error);
        alert("فشل الحذف: " + error.message);
    }
}

// ======================================
// ADD OUR STORY DAILY MEMORY
// ======================================

function renderStoryForm(area) {
    area.replaceChildren();

    const form = document.createElement("form");
    form.className = "control-panel";

    const title = createElement("h3", "control-section-title", "إضافة ذكريات Our Story");

    const hint = createElement(
        "p",
        "form-hint",
        "اختار اليوم، وبعدها أضف لحد 3 صور وفويسين ورسالة واحدة. تقدر تضيف جزء من المحتوى وتسيب الباقي فاضي."
    );

    const dateLabel = createElement("label", "", "تاريخ الذكرى");
    const dateInput = document.createElement("input");
    dateInput.type = "date";
    dateInput.required = true;

    const today = new Date();
    const localToday = new Date(
        today.getTime() - today.getTimezoneOffset() * 60000
    ).toISOString().slice(0, 10);

    dateInput.value = localToday;

    const photosLabel = createElement("label", "", "الصور (حد أقصى 3)");
    const photosInput = document.createElement("input");
    photosInput.type = "file";
    photosInput.accept = "image/*";
    photosInput.multiple = true;

    const audioLabel = createElement("label", "", "الفويسات (حد أقصى 2)");
    const audioInput = document.createElement("input");
    audioInput.type = "file";
    audioInput.accept = "audio/*";
    audioInput.multiple = true;

    const messageLabel = createElement("label", "", "الرسالة اليومية");
    const messageInput = document.createElement("textarea");
    messageInput.placeholder = "اكتبوا رسالة اليوم...";

    const submit = createElement("button", "control-button", "حفظ ذكريات اليوم");
    submit.type = "submit";

    const feedback = createFeedback();

    [
        dateInput,
        photosInput,
        audioInput,
        messageInput
    ].forEach(styleFormElement);

    form.append(
        title,
        hint,
        dateLabel,
        dateInput,
        photosLabel,
        photosInput,
        audioLabel,
        audioInput,
        messageLabel,
        messageInput,
        submit,
        feedback
    );

    area.appendChild(form);

    form.addEventListener("submit", async event => {
        event.preventDefault();

        const photos = Array.from(photosInput.files || []);
        const audios = Array.from(audioInput.files || []);
        const message = messageInput.value.trim();
        const day = dateInput.value;

        if (!day) {
            showFeedback(feedback, "اختار تاريخ الذكرى الأول.", true);
            return;
        }

        if (photos.length > 3) {
            showFeedback(feedback, "مسموح تضيف 3 صور بحد أقصى.", true);
            return;
        }

        if (audios.length > 2) {
            showFeedback(feedback, "مسموح تضيف فويسين بحد أقصى.", true);
            return;
        }

        if (!photos.length && !audios.length && !message) {
            showFeedback(feedback, "أضف صورة أو فويس أو اكتب رسالة الأول.", true);
            return;
        }

        submit.disabled = true;
        showFeedback(feedback, "جاري حفظ ذكريات اليوم...");

        const uploadedPaths = [];
        const insertedIds = [];

        try {
            const entries = [];

            for (let index = 0; index < photos.length; index++) {
                entries.push({
                    item_type: "photo",
                    slot_number: index + 1,
                    file: photos[index]
                });
            }

            for (let index = 0; index < audios.length; index++) {
                entries.push({
                    item_type: "audio",
                    slot_number: index + 1,
                    file: audios[index]
                });
            }

            if (message) {
                entries.push({
                    item_type: "message",
                    slot_number: 1,
                    message_text: message
                });
            }

            for (const entry of entries) {
                let path = null;

                if (entry.file) {
                    path = makeDailyStoragePath(day, entry.file);

                    const { error: uploadError } = await db.storage
                        .from(BUCKET)
                        .upload(path, entry.file);

                    if (uploadError) throw uploadError;
                    uploadedPaths.push(path);
                }

                const record = {
                    day_date: day,
                    author_email: currentUser.email.toLowerCase(),
                    item_type: entry.item_type,
                    slot_number: entry.slot_number,
                    storage_path: path,
                    message_text: entry.message_text || null,
                   // is_published: false,
                   // published_at: null
                    is_published: true,
                    published_at: new Date().toISOString()
                };

                const { data, error: insertError } = await db
                    .from("memory_items")
                    .insert(record)
                    .select("id")
                    .single();

                if (insertError) throw insertError;
                insertedIds.push(data.id);
            }

         //   showFeedback(
           //     feedback,
             //   "اتحفظت ذكريات اليوم كمسودة، وهتظهر في الأرشيف بعد النشر ❤️"
            showFeedback(feedback, "اتنشرت ذكريات اليوم بنجاح ❤️");
form.reset();
dateInput.value = localToday;
await loadStoryArchive();
            );

            form.reset();
            dateInput.value = localToday;

        } catch (error) {
            console.error(error);

            if (insertedIds.length) {
                await db.from("memory_items")
                    .delete()
                    .in("id", insertedIds);
            }

            if (uploadedPaths.length) {
                await db.storage.from(BUCKET).remove(uploadedPaths);
            }

            showFeedback(
                feedback,
                "حصل خطأ أثناء الحفظ: " + error.message,
                true
            );

        } finally {
            submit.disabled = false;
        }
    });
}

// ======================================
// START
// ======================================

checkUser();
