// Bundled into www/vendor/native.js and loaded only inside the iPhone app.
import {Health} from '@capgo/capacitor-health';
import {LocalNotifications} from '@capacitor/local-notifications';
import {Filesystem} from '@capacitor/filesystem';
import {Share} from '@capacitor/share';
window.Native={Health,LocalNotifications,Filesystem,Share};
