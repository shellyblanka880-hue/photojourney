import {
    firestore,
    storage,
    auth
}
from "./firebase.js";


import {
    signInWithEmailAndPassword,
    signOut
}
from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";


import {
    doc,
    getDoc,
    getDocs,
    setDoc,
    updateDoc,
    deleteDoc,
    deleteField,
    collection,
    addDoc,
    query,
    orderBy,
    onSnapshot
}
from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";


import {
    ref,
    uploadBytes,
    getDownloadURL,
    deleteObject
}
from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";



// =====================================================
// APP STATE
// =====================================================

let currentUser = {
    role: "",
    name: ""
};

let currentDay = "";

let currentPhotoId = "";

let currentPhoto = null;

let musicMuted = false;


// Real-time listeners
let photosUnsubscribe = null;

let commentsUnsubscribe = null;

let commentCountUnsubscribes = [];



// =====================================================
// ELEMENTS
// =====================================================

const music =
document.getElementById("backgroundMusic");

const musicButton =
document.getElementById("musicButton");

const backButton =
document.getElementById("backButton");

const addPhotoButton =
document.getElementById("addPhotoButton");

const photoInput =
document.getElementById("photoInput");

const gallery =
document.getElementById("gallery");

const dayScreen =
document.getElementById("dayScreen");

const fullPhoto =
document.getElementById("fullPhoto");

const photoLocation =
document.getElementById("photoLocation");

const commentsList =
document.getElementById("commentsList");

const commentInput =
document.getElementById("commentInput");

const sendCommentButton =
document.getElementById("sendComment");

const editorPhotoActions =
document.getElementById("editorPhotoActions");

const setCoverButton =
document.getElementById("setCoverButton");

const deletePhotoButton =
document.getElementById("deletePhotoButton");



// =====================================================
// SCREEN NAVIGATION
// =====================================================

function showScreen(screenId) {

    document
    .querySelectorAll(".screen")
    .forEach(screen => {

        screen.classList.add("hidden");

    });


    const target =
    document.getElementById(screenId);


    if (target) {

        target.classList.remove("hidden");

    }


    // Hide back button only on the first screen
    if (screenId === "welcomeScreen") {

        backButton.style.display =
        "none";

    }

    else {

        backButton.style.display =
        "flex";

    }


    // Add photo button:
    // only editors can see it
    if (addPhotoButton) {

        if (
            screenId === "dayScreen" &&
            currentUser.role === "editor"
        ) {

            addPhotoButton.style.display =
            "block";

        }

        else {

            addPhotoButton.style.display =
            "none";

        }

    }


    // Editor controls:
    // Set cover + Delete
    if (editorPhotoActions) {

        if (
            screenId === "photoScreen" &&
            currentUser.role === "editor"
        ) {

            editorPhotoActions
            .classList
            .remove("hidden");

        }

        else {

            editorPhotoActions
            .classList
            .add("hidden");

        }

    }


    // Stop comments listener
    // after leaving photo screen
    if (
        screenId !== "photoScreen" &&
        commentsUnsubscribe
    ) {

        commentsUnsubscribe();

        commentsUnsubscribe =
        null;

    }


    // Stop photo listener
    // after leaving day/photo area
    if (
        screenId !== "dayScreen" &&
        screenId !== "photoScreen" &&
        photosUnsubscribe
    ) {

        photosUnsubscribe();

        photosUnsubscribe =
        null;

    }


    if (
        screenId !== "dayScreen" &&
        screenId !== "photoScreen"
    ) {

        clearCommentCountListeners();

    }


    // Reload covers every time
    // Tuscany screen opens
    if (screenId === "daysScreen") {

        loadDayCovers();

    }

}



// =====================================================
// BACK BUTTON
// =====================================================

function goBack() {

    console.log("BACK BUTTON PRESSED");


    const currentScreen =
    document.querySelector(
        ".screen:not(.hidden)"
    );


    if (!currentScreen) {

        showScreen("welcomeScreen");

        return;

    }


    switch (currentScreen.id) {

        case "photoScreen":

            showScreen("dayScreen");

            startPhotosListener();

            break;


        case "dayScreen":

            showScreen("daysScreen");

            break;


        case "daysScreen":

            showScreen("welcomeScreen");

            break;


        case "viewerScreen":

            showScreen("welcomeScreen");

            break;


        case "editorScreen":

            showScreen("welcomeScreen");

            break;


        default:

            showScreen("welcomeScreen");

            break;

    }

}


// Use pointerdown instead of click.
// This works with mouse, touch and phone screens.

backButton.addEventListener(
    "pointerdown",
    event => {

        event.preventDefault();

        event.stopPropagation();

        goBack();

    }
);



// =====================================================
// MUSIC
// =====================================================

async function toggleMusic() {

    console.log("MUSIC BUTTON PRESSED");


    if (!music) {

        console.error(
            "Music element not found"
        );

        return;

    }


    if (music.paused) {

        try {

            await music.play();

            musicMuted = false;

            musicButton.innerText =
            "🔊";

        }

        catch (error) {

            console.error(
                "Music play error:",
                error
            );

        }

    }

    else {

        music.pause();

        musicMuted = true;

        musicButton.innerText =
        "🔇";

    }

}


// Use pointerdown instead of click.
// This works with mouse, touch and phone screens.

musicButton.addEventListener(
    "pointerdown",
    event => {

        event.preventDefault();

        event.stopPropagation();

        toggleMusic();

    }
);



function startMusic() {

    if (
        !musicMuted &&
        music
    ) {

        music
        .play()
        .catch(() => {});

    }

}



// =====================================================
// WELCOME - VIEWER
// =====================================================

document
.getElementById("viewerButton")
.addEventListener(
    "click",
    async () => {

        startMusic();


        try {

            await signOut(auth);

        }

        catch (error) {

            console.log(
                "No editor session to sign out"
            );

        }


        currentUser.role =
        "viewer";

        currentUser.name =
        "";


        showScreen(
            "viewerScreen"
        );

    }
);



// =====================================================
// WELCOME - EDITOR
// =====================================================

document
.getElementById("editorButton")
.addEventListener(
    "click",
    () => {

        startMusic();


        showScreen(
            "editorScreen"
        );

    }
);



// =====================================================
// VIEWER LOGIN
// =====================================================

document
.getElementById("viewerContinue")
.addEventListener(
    "click",
    () => {

        currentUser.role =
        "viewer";


        currentUser.name =
        document
        .getElementById(
            "viewerName"
        )
        .value
        .trim();


        showScreen(
            "daysScreen"
        );

    }
);



// =====================================================
// EDITOR LOGIN
// =====================================================

document
.getElementById("editorLogin")
.addEventListener(
    "click",
    async () => {

        const email =
        document
        .getElementById(
            "editorEmail"
        )
        .value
        .trim();


        const password =
        document
        .getElementById(
            "editorPassword"
        )
        .value;


        if (
            email === "" ||
            password === ""
        ) {

            alert(
                "Please enter email and password"
            );

            return;

        }


        try {

            await signInWithEmailAndPassword(
                auth,
                email,
                password
            );


            currentUser.role =
            "editor";


            currentUser.name =
            "Editor";


            showScreen(
                "daysScreen"
            );

        }

        catch (error) {

            console.error(
                "Editor login error:",
                error
            );


            alert(
                "Wrong email or password"
            );

        }

    }
);



// =====================================================
// OPEN DAY
// =====================================================

document
.querySelectorAll(".dayButton")
.forEach(day => {

    day.addEventListener(
        "click",
        () => {

            currentDay =
            day.dataset.day;


            const title =
            day
            .parentElement
            .querySelector("h3")
            .innerText;


            document
            .getElementById(
                "dayTitle"
            )
            .innerText =
            title;


            dayScreen.dataset.day =
            currentDay;


            showScreen(
                "dayScreen"
            );


            startPhotosListener();

        }
    );

});



// =====================================================
// CLEAR COMMENT COUNT LISTENERS
// =====================================================

function clearCommentCountListeners() {

    commentCountUnsubscribes
    .forEach(unsubscribe => {

        unsubscribe();

    });


    commentCountUnsubscribes =
    [];

}



// =====================================================
// REAL-TIME PHOTOS
// =====================================================

function startPhotosListener() {

    if (photosUnsubscribe) {

        photosUnsubscribe();

    }


    clearCommentCountListeners();


    gallery.innerHTML =
    "";


    const photosRef =
    collection(
        firestore,
        "trips",
        "italy2026",
        "days",
        currentDay,
        "photos"
    );


    const photosQuery =
    query(
        photosRef,
        orderBy(
            "uploadedAt",
            "asc"
        )
    );


    photosUnsubscribe =
    onSnapshot(

        photosQuery,

        snapshot => {

            clearCommentCountListeners();


            gallery.innerHTML =
            "";


            snapshot.forEach(
                photoDocument => {

                    createPhotoCard(
                        photoDocument.data(),
                        photoDocument.id
                    );

                }
            );

        },

        error => {

            console.error(
                "Photo listener error:",
                error
            );

        }

    );

}



// =====================================================
// PHOTO CARD
// =====================================================

function createPhotoCard(
    photo,
    photoId
) {

    const card =
    document.createElement(
        "div"
    );


    card.className =
    "photoCard";


    const image =
    document.createElement(
        "img"
    );


    image.src =
    photo.imageUrl;


    image.className =
    "photoPlaceholder";


    image.alt =
    photo.location ||
    "Trip photo";


    const location =
    document.createElement(
        "p"
    );


    location.innerText =
    "📍 " +
    (
        photo.location ||
        ""
    );


    const commentCount =
    document.createElement(
        "span"
    );


    commentCount.innerText =
    "💬 0";


    card.appendChild(image);

    card.appendChild(location);

    card.appendChild(commentCount);


    const commentsRef =
    collection(
        firestore,
        "trips",
        "italy2026",
        "days",
        currentDay,
        "photos",
        photoId,
        "comments"
    );


    const unsubscribe =
    onSnapshot(

        commentsRef,

        snapshot => {

            commentCount.innerText =
            "💬 " +
            snapshot.size;

        },

        error => {

            console.error(
                "Comment count error:",
                error
            );

        }

    );


    commentCountUnsubscribes
    .push(unsubscribe);


    card.addEventListener(
        "click",
        () => {

            openPhoto(
                photo,
                photoId
            );

        }
    );


    gallery.appendChild(
        card
    );

}



// =====================================================
// OPEN PHOTO
// =====================================================

function openPhoto(
    photo,
    photoId
) {

    currentPhoto =
    photo;


    currentPhotoId =
    photoId;


    fullPhoto.src =
    photo.imageUrl;


    photoLocation.innerText =
    "📍 " +
    (
        photo.location ||
        ""
    );


    showScreen(
        "photoScreen"
    );


    startCommentsListener();

}



// =====================================================
// REAL-TIME COMMENTS
// =====================================================

function startCommentsListener() {

    if (commentsUnsubscribe) {

        commentsUnsubscribe();

    }


    commentsList.innerHTML =
    "";


    const commentsRef =
    collection(
        firestore,
        "trips",
        "italy2026",
        "days",
        currentDay,
        "photos",
        currentPhotoId,
        "comments"
    );


    const commentsQuery =
    query(
        commentsRef,
        orderBy(
            "createdAt",
            "asc"
        )
    );


    commentsUnsubscribe =
    onSnapshot(

        commentsQuery,

        snapshot => {

            commentsList.innerHTML =
            "";


            snapshot.forEach(
                commentDocument => {

                    const comment =
                    commentDocument.data();


                    const p =
                    document.createElement(
                        "p"
                    );


                    p.innerText =
                    (
                        comment.name ||
                        "Guest"
                    )
                    +
                    ": "
                    +
                    comment.text;


                    commentsList
                    .appendChild(p);

                }
            );

        },

        error => {

            console.error(
                "Comments listener error:",
                error
            );

        }

    );

}



// =====================================================
// SEND COMMENT
// =====================================================

sendCommentButton
.addEventListener(
    "click",
    async () => {

        const text =
        commentInput
        .value
        .trim();


        if (text === "") {

            return;

        }


        if (!currentPhotoId) {

            return;

        }


        try {

            sendCommentButton.disabled =
            true;


            const commentsRef =
            collection(
                firestore,
                "trips",
                "italy2026",
                "days",
                currentDay,
                "photos",
                currentPhotoId,
                "comments"
            );


            await addDoc(
                commentsRef,
                {

                    name:
                    currentUser.name ||
                    "Guest",

                    text:
                    text,

                    createdAt:
                    Date.now()

                }
            );


            commentInput.value =
            "";

        }

        catch (error) {

            console.error(
                "Comment error:",
                error
            );


            alert(
                "Could not send comment"
            );

        }

        finally {

            sendCommentButton.disabled =
            false;

        }

    }
);



// =====================================================
// ADD PHOTO
// =====================================================

if (
    addPhotoButton &&
    photoInput
) {

    addPhotoButton
    .addEventListener(
        "click",
        () => {

            if (
                currentUser.role !==
                "editor"
            ) {

                return;

            }


            photoInput.click();

        }
    );


    photoInput
    .addEventListener(
        "change",
        async () => {

            const file =
            photoInput.files[0];


            if (!file) {

                return;

            }


            const location =
            prompt(
                "Enter the location for this photo:"
            );


            if (
                location === null
            ) {

                photoInput.value =
                "";

                return;

            }


            try {

                addPhotoButton.disabled =
                true;


                addPhotoButton.innerText =
                "...";


                const fileName =
                Date.now()
                +
                "-"
                +
                file.name;


                const storagePath =
                "trips/italy2026/"
                +
                currentDay
                +
                "/"
                +
                fileName;


                const storageRef =
                ref(
                    storage,
                    storagePath
                );


                await uploadBytes(
                    storageRef,
                    file
                );


                const imageUrl =
                await getDownloadURL(
                    storageRef
                );


                const photosRef =
                collection(
                    firestore,
                    "trips",
                    "italy2026",
                    "days",
                    currentDay,
                    "photos"
                );


                await addDoc(
                    photosRef,
                    {

                        imageUrl:
                        imageUrl,

                        storagePath:
                        storagePath,

                        location:
                        location.trim(),

                        uploadedAt:
                        Date.now()

                    }
                );


                photoInput.value =
                "";

            }

            catch (error) {

                console.error(
                    "Photo upload error:",
                    error
                );


                alert(
                    "There was a problem uploading the photo"
                );

            }

            finally {

                addPhotoButton.disabled =
                false;


                addPhotoButton.innerText =
                "+";

            }

        }
    );

}



// =====================================================
// SET PHOTO AS DAY COVER
// =====================================================

if (setCoverButton) {

    setCoverButton
    .addEventListener(
        "click",
        async () => {

            if (
                currentUser.role !==
                "editor"
            ) {

                return;

            }


            if (!currentPhoto) {

                return;

            }


            try {

                setCoverButton.disabled =
                true;


                const dayRef =
                doc(
                    firestore,
                    "trips",
                    "italy2026",
                    "days",
                    currentDay
                );


                await setDoc(
                    dayRef,
                    {

                        coverImageUrl:
                        currentPhoto.imageUrl,

                        coverPhotoId:
                        currentPhotoId

                    },
                    {
                        merge: true
                    }
                );


                const dayButton =
                document.querySelector(
                    `.dayButton[data-day="${currentDay}"]`
                );


                if (dayButton) {

                    dayButton.style
                    .backgroundImage =
                    `url("${currentPhoto.imageUrl}")`;


                    dayButton.style
                    .backgroundSize =
                    "cover";


                    dayButton.style
                    .backgroundPosition =
                    "center";


                    dayButton.style
                    .backgroundRepeat =
                    "no-repeat";

                }


                alert(
                    "Day cover updated!"
                );

            }

            catch (error) {

                console.error(
                    "Cover error:",
                    error
                );


                alert(
                    "Could not update day cover"
                );

            }

            finally {

                setCoverButton.disabled =
                false;

            }

        }
    );

}



// =====================================================
// DELETE PHOTO
// =====================================================

if (deletePhotoButton) {

    deletePhotoButton
    .addEventListener(
        "click",
        async () => {

            if (
                currentUser.role !==
                "editor"
            ) {

                return;

            }


            if (
                !currentPhoto ||
                !currentPhotoId
            ) {

                return;

            }


            const confirmed =
            confirm(
                "Are you sure you want to delete this photo?"
            );


            if (!confirmed) {

                return;

            }


            deletePhotoButton.disabled =
            true;


            try {

                const photoToDelete =
                currentPhoto;


                const photoIdToDelete =
                currentPhotoId;


                const dayRef =
                doc(
                    firestore,
                    "trips",
                    "italy2026",
                    "days",
                    currentDay
                );


                const daySnap =
                await getDoc(
                    dayRef
                );


                let wasCover =
                false;


                if (daySnap.exists()) {

                    const dayData =
                    daySnap.data();


                    wasCover =
                    (
                        dayData.coverPhotoId ===
                        photoIdToDelete
                    )
                    ||
                    (
                        dayData.coverImageUrl ===
                        photoToDelete.imageUrl
                    );

                }



                // Delete comments
                const commentsRef =
                collection(
                    firestore,
                    "trips",
                    "italy2026",
                    "days",
                    currentDay,
                    "photos",
                    photoIdToDelete,
                    "comments"
                );


                const commentsSnapshot =
                await getDocs(
                    commentsRef
                );


                const commentDeletes =
                [];


                commentsSnapshot
                .forEach(
                    commentDocument => {

                        commentDeletes.push(
                            deleteDoc(
                                commentDocument.ref
                            )
                        );

                    }
                );


                await Promise.all(
                    commentDeletes
                );



                // Delete image from Storage
                try {

                    let imageStorageRef;


                    if (
                        photoToDelete.storagePath
                    ) {

                        imageStorageRef =
                        ref(
                            storage,
                            photoToDelete.storagePath
                        );

                    }

                    else {

                        imageStorageRef =
                        ref(
                            storage,
                            photoToDelete.imageUrl
                        );

                    }


                    await deleteObject(
                        imageStorageRef
                    );

                }

                catch (storageError) {

                    if (
                        storageError.code !==
                        "storage/object-not-found"
                    ) {

                        throw storageError;

                    }

                }



                // Delete Firestore photo
                const photoRef =
                doc(
                    firestore,
                    "trips",
                    "italy2026",
                    "days",
                    currentDay,
                    "photos",
                    photoIdToDelete
                );


                await deleteDoc(
                    photoRef
                );



                // Delete day cover if this
                // photo was the cover
                if (wasCover) {

                    await updateDoc(
                        dayRef,
                        {

                            coverImageUrl:
                            deleteField(),

                            coverPhotoId:
                            deleteField()

                        }
                    );


                    const dayButton =
                    document.querySelector(
                        `.dayButton[data-day="${currentDay}"]`
                    );


                    if (dayButton) {

                        dayButton.style
                        .backgroundImage =
                        "none";

                    }

                }



                if (commentsUnsubscribe) {

                    commentsUnsubscribe();

                    commentsUnsubscribe =
                    null;

                }


                currentPhoto =
                null;


                currentPhotoId =
                "";


                fullPhoto.src =
                "";


                commentsList.innerHTML =
                "";


                showScreen(
                    "dayScreen"
                );


                startPhotosListener();


                alert(
                    "Photo deleted"
                );

            }

            catch (error) {

                console.error(
                    "Delete photo error:",
                    error
                );


                alert(
                    "Could not delete photo"
                );

            }

            finally {

                deletePhotoButton.disabled =
                false;

            }

        }
    );

}



// =====================================================
// LOAD DAY COVERS
// =====================================================

async function loadDayCovers() {

    const dayButtons =
    document.querySelectorAll(
        ".dayButton"
    );


    for (
        const dayButton
        of dayButtons
    ) {

        const day =
        dayButton.dataset.day;


        try {

            const dayRef =
            doc(
                firestore,
                "trips",
                "italy2026",
                "days",
                day
            );


            const daySnap =
            await getDoc(
                dayRef
            );


            if (
                daySnap.exists() &&
                daySnap.data()
                .coverImageUrl
            ) {

                const coverUrl =
                daySnap.data()
                .coverImageUrl;


                dayButton.style
                .backgroundImage =
                `url("${coverUrl}")`;


                dayButton.style
                .backgroundSize =
                "cover";


                dayButton.style
                .backgroundPosition =
                "center";


                dayButton.style
                .backgroundRepeat =
                "no-repeat";

            }

            else {

                dayButton.style
                .backgroundImage =
                "none";

            }

        }

        catch (error) {

            console.error(
                "Cover loading error:",
                error
            );

        }

    }

}



// =====================================================
// INITIAL STATE
// =====================================================

showScreen(
    "welcomeScreen"
);


console.log(
    "POINTER BUTTON VERSION LOADED"
);