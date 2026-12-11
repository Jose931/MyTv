# How to install MyTv on Windows

🇪🇸 [Versión en español](../instalacion-windows.md)

This guide takes you step by step to a working MyTv on your Windows 10 or 11 (64-bit) computer. No technical knowledge needed. It takes **less than 5 minutes**.

---

## Before you start

You need:

- A computer with **Windows 10 or 11** (64-bit) connected to the internet.
- The installer file **`MyTv-Setup-<version>.exe`** (for example `MyTv-Setup-1.1.0.exe`). You download it from the MyTv releases page, as explained in step 1.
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

On the sign-in screen enter the **server**, your **username** and your **password**, and click **Sign in**. MyTv will download the content (it can take a couple of minutes the first time).

---

## How to use it

- **Mouse**: hover over what you want and click. At the top left there is a **← Back** button on every screen (except the home screen).
- **Keyboard**: the **arrow keys** move the selection, **Enter** chooses, **Esc** goes back and the **space bar** pauses or resumes the video.
- Inside a video, move the mouse or press any key to see the controls (back 10 s, pause, forward 10 s, audio and subtitles).

---

## Updating MyTv

**MyTv updates itself.** You don't have to download anything. Every time you open it, it checks whether there is a newer version:

- **If there is no newer version**, you see nothing: it opens as usual.
- **If there is one**, the **"Updating to version X…"** screen appears with a progress bar. When it finishes, MyTv closes and opens again by itself with the new version, with no installer windows. It usually takes less than 3 minutes. If it does not reopen by itself, just open it yourself from the desktop or the Start menu.
- If you don't want to wait, click **Skip** (or press **Esc**). MyTv opens with the version you already have and tries again the next time you open it.
- **If there is no internet**, or the check takes longer than 10 seconds, MyTv opens with the version you have, with no messages.
- **If the update fails**, you will see the message **"The update could not be completed. The current version will open."** Click **OK** and keep using MyTv as usual. It will try again next time.

Your account, **My list**, **Continue watching** and your preferences are always kept when updating.

To see which version you have, open **Settings**: at the bottom it says **Version 1.1.0** (or whichever it is).

If you prefer to update by hand, download the new installer as in step 1 and run it as in step 2: it installs over the old one and also keeps your data.

---

## Uninstalling MyTv

1. Press the **Windows** key, type **Installed apps** and press **Enter**.
2. Find **MyTv**, click the three dots on its right and choose **Uninstall**.
3. The uninstaller asks **"Also delete your data (account, My list, Continue watching and preferences)?"**:
   - **No** (selected by default): MyTv is removed but your data is kept. If you install it again, you are still signed in and everything is as you left it.
   - **Yes**: MyTv and all your data are removed.

---

## Common problems

| Problem | Solution |
|---------|----------|
| Windows won't let me run the installer | Follow point 2 of step 2: **More info** → **Run anyway**. |
| The installer says it can't install in the folder I chose | It is a protected Windows folder. Click **< Back** and choose another one, or keep the suggested one. |
| I see "The update could not be completed. The current version will open." | Nothing to worry about: click **OK** and use MyTv. It tries again the next time you open it. If you always see it, download the new installer from step 1 and install it over the old one. |
| After an update, MyTv doesn't open by itself | Open it yourself from the desktop or the Start menu. If it still won't open, download the installer from step 1 and run it over the old one: it repairs MyTv and keeps your data. |
| There is no picture when playing | Close MyTv and open it again. If it is still the same, reinstall it with the file from step 1. |
| "No internet connection" | Check that the computer is connected to the internet and click **Retry**. |
| "The provider's server is not responding" | The provider may be down. Wait a bit and click **Retry**. |
| "Wrong username or password" | Check the details your provider gave you (mind upper and lower case!). |
| Something failed and I want to know what | In **Settings → Error log** (or the "Error log" link on the sign-in screen) you will see the latest errors with date and time. |
