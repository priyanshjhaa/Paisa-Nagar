import { open } from './open'

export const about = () => open('form', `
  <h2>Privacy and disclaimer</h2>
  <h3>Your numbers stay with you</h3>
  <p>Everything you type is saved only in this browser, on this device. It is never sent to us or to anyone else. There are no accounts, no ads, no tracking and no cookies.</p>
  <p>As with any website, the company hosting this page can see that a visit happened, including its IP address. It cannot see your numbers.</p>
  <h3>Keeping them safe is up to you</h3>
  <p>We have no copy, so we cannot bring your town back. Clearing browser data, using a private window or losing the device erases it. Download a backup now and then, and keep the file somewhere private: anyone who opens it can read it.</p>
  <p>Anyone using this browser can open your town. Use nicknames for accounts, and never type account numbers or passwords.</p>
  <h3>This is a game, not financial advice</h3>
  <p>Paisa Nagar helps you see your own money. Dream Town is made up. Time travel draws one steady line from guesses, before taxes and fees, and real life will differ. Please check with a qualified adviser before making big decisions.</p>
  <div class="foot"><button class="go" value="close">Close</button></div>`)
