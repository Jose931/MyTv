# How to install MyTv on Windows

🇪🇸 [Versión en español](../instalacion-windows.md)

This guide takes you step by step to a working MyTv on your Windows 10 or 11 (64-bit) computer. No technical knowledge needed. It takes **less than 5 minutes**.

---

## Before you start

You need:

- A computer with **Windows 10 or 11** (64-bit) connected to the internet.
- The installer file **`MyTv-Setup-<version>.exe`** (for example `MyTv-Setup-1.1.0.exe`). You download it from the MyTv releases page, as explained in step 1.
- An **authorised email** to create your MyTv account. Ask the person who gave you MyTv to authorise it.
- Your IPTV account details: the **server address**, your **username** and your **password** (your provider gives them to you).

You do not need administrator permissions: MyTv is installed only for your Windows user.

---

## Step 1 – Download the installer

1. Open the MyTv releases page in your browser: **<https://github.com/Jose931/MyTv/releases>**.
2. Find the newest version (the first one in the list, marked **Latest**) and expand **Assets** if needed.
3. Click **`MyTv-Setup-<version>.exe`** to download it. It is saved in your **Downloads** folder. (The other files, `.blockmap` and `latest.yml`, are not needed.)

---

## Step 2 – Install MyTv

1. **Double-click** `MyTv-Setup-<version>.exe`.
2. Windows may show a blue window saying **"Windows protected your PC"** (SmartScreen). This is normal: MyTv is not digitally signed, and Windows warns about any program that isn't. To continue:
   1. Click **More info**.
   2. Click **Run anyway**.
3. **Language**: a small window called *Installer Language* appears (in English, because you haven't chosen a language yet). Pick **Español** or **English** from the drop-down (Spanish is preselected) and click **OK**. The rest of the installer appears in the language you chose.
4. **Installation folder**: leave it as it is (`C:\Users\<you>\AppData\Local\Programs\MyTv`) and click **Next**. If you prefer another one, click **Browse…**, choose the folder and then **Next**.
   - MyTv cannot be installed in protected Windows folders such as `C:\Program Files`, because that needs administrator rights. If you pick one, the installer warns you and you can go back with **< Back** to choose another.
5. Wait a few seconds while it installs.
6. On the last screen leave the **Open MyTv** box ticked and click **Finish**. MyTv opens.

The installer creates a **MyTv** icon (a blue television with a yellow play button) on the **desktop** and in the **Start menu**.

---

## Step 3 – Open MyTv

The first time it opens by itself, if you left the box ticked. Afterwards you can open it from:

- the **desktop** (MyTv icon), or
- the **Start menu**: press the **Windows** key, type `MyTv` and press **Enter**.

### The first time

1. **Create your MyTv account**: click **Create account** and enter your authorised email and a password of at least 8 characters, twice. This is a new password, different from your IPTV one.
   - If you already have an account, for example because you use MyTv on the TV, enter your email and password, click **Sign in** and choose your profile on **"Who's watching?"**. Nothing else is needed.
2. **Connect your IPTV**: enter your provider's **server**, **username** and **password**, and click **Sign in**. You only do this once: on your other devices you just sign in to your MyTv account.
3. **Create your first profile**: enter a name and, if you like, choose a picture. You can have up to 5 profiles, each with its own Favourites and Continue watching. You add the others in **Settings → Switch profile**.

MyTv will download the content (it can take a couple of minutes the first time). From then on you only have to choose your profile on **"Who's watching?"**.

---

## How to use it

- **Mouse**: hover over something to highlight it and click to choose it. The **scroll wheel** moves the page little by little and, in rows of covers, the **‹ ›** arrows move on to the next ones. At the top left there is a **← Back** button on every screen (except the home screen).
- **Keyboard**: the **arrow keys** move the selection, **Enter** chooses, **Esc** goes back and the **space bar** pauses or resumes the video. If you have just used the mouse, the first arrow key only shows you where the selection is; the next ones move it.
- **Full screen**: click the window's **maximise** button. To leave it, press **Esc** on the home screen or **Windows + ↓**. MyTv remembers: if you close it in full screen, it opens that way again.
- **Switch profile**: click the box with your profile picture, at the top left of the home screen.
- Inside a video, move the mouse or press any key to see the controls (back 10 s, pause, forward 10 s, audio and subtitles).
- To leave a film or an episode, **Esc** or **← Back** ask first: the video pauses and MyTv tells you which minute you are at. Choose **Stop** to leave or **Cancel** to keep watching. Live channels close without asking.

---

## Updating MyTv

**MyTv updates itself.** You don't have to download anything. Every time you open it, it checks whether there is a newer version:

- **If there is no newer version**, you see nothing: it opens as usual.
- **If there is one**, the **"Updating to version X…"** screen appears with a progress bar. When it finishes, MyTv closes and opens again by itself with the new version, with no installer windows. It usually takes less than 3 minutes. If it does not reopen by itself, just open it yourself from the desktop or the Start menu.
- If you don't want to wait, click **Skip** (or press **Esc**). MyTv opens with the version you already have and tries again the next time you open it.
- **If there is no internet**, or the check takes longer than 10 seconds, MyTv opens with the version you have, with no messages.
- **If the update fails**, you will see the message **"The update could not be completed. The current version will open."** Click **OK** and keep using MyTv as usual. It will try again next time.

Your account, **Favourites**, **Continue watching** and your preferences are kept when updating.

> **When moving to the version that asks before leaving a video**, update **both devices**, the computer and the TV ([how to update the TV](../instalacion-lg-webos.md), in Spanish). If one of them still has the previous version and you watch a title there, the audio and subtitles you had chosen for it are lost. Then, on each device, select **Settings → Refresh content**: that way you get the **Skip intro** button sooner.

> **If you are coming from a version without MyTv accounts** (it opened directly with your IPTV details), this time is different: you have to create the account and **enter your IPTV details again, once**. Have them at hand. The Favourites and Continue watching from that version are not kept. Your subscription does not change.

To see which version you have, open **Settings**: at the bottom it says **Version 1.1.0** (or whichever it is).

If you prefer to update by hand, download the new installer as in step 1 and run it as in step 2: it installs over the old one, with the same result.

---

## Uninstalling MyTv

1. Press the **Windows** key, type **Installed apps** and press **Enter**.
2. Find **MyTv**, click the three dots on its right and choose **Uninstall**.
3. The uninstaller asks **"Also delete your data (account, My list, Continue watching and preferences)?"**:
   - **No** (selected by default): MyTv is removed but your data is kept. If you install it again, you are still signed in and everything is as you left it.
   - **Yes**: MyTv is removed, along with all the data stored **on that computer**.

Either way, your MyTv account still exists, with your profiles, Favourites and Continue watching. You get them back when you sign in again.

---

## Common problems

| Problem | Solution |
|---------|----------|
| Windows won't let me run the installer | Follow point 2 of step 2: **More info** → **Run anyway**. |
| The installer says it can't install in the folder I chose | It is a protected Windows folder. Click **< Back** and choose another one, or keep the suggested one. |
| I see "The update could not be completed. The current version will open." | Nothing to worry about: click **OK** and use MyTv. It tries again the next time you open it. If you always see it, download the new installer from step 1 and install it over the old one. |
| After an update, MyTv doesn't open by itself | Open it yourself from the desktop or the Start menu. If it still won't open, download the installer from step 1 and run it over the old one: it repairs MyTv and keeps your data. |
| There is no picture when playing | Close MyTv and open it again. If it is still the same, reinstall it with the file from step 1. |
| "This email is not authorised to create an account" | Ask the person who gave you MyTv to authorise your email, and check that you typed it correctly. |
| I don't remember my MyTv password | On the sign-in screen click **I forgot my password**. You will get an email with a link that is valid for 1 hour. If you don't see it, check your **spam** folder. |
| "Can't connect to your MyTv account. Changes will be synced later." | Click **OK** and carry on: you can watch your IPTV as usual. In Spain it can happen during football matches, because of the blocks applied by internet providers. |
| "No internet connection" | Check that the computer is connected to the internet and click **Retry**. |
| "The provider's server is not responding" | The provider may be down. Wait a bit and click **Retry**. |
| "Wrong username or password" | Check the details your provider gave you (mind upper and lower case!). |
| Something failed and I want to know what | In **Settings → Error log** (or the "Error log" link on the sign-in screen) you will see the latest errors with date and time. |
