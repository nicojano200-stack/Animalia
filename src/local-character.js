// Local presentation only. This module must never be used to build player,
// replay, save, or network state. Normal and remote players stay hamsters.
export const LOCAL_IS_DEVELOPER=false;
export const LOCAL_DEVELOPER_APPEARANCE_ENABLED=false;
export const DEVELOPER_CHARACTER_SKIN = Object.freeze({
  fur: '#6870aa',
  cream: '#f3ead1',
  eyes: '#35d5cb',
  eyeStyle: 'narrow',
  clothing: Object.freeze({id: 'developer-cape', color: '#59376f', accent: '#edc765'}),
  hat: Object.freeze({id: 'developer-crown', color: '#f2c85b', accent: '#71e1d1'}),
  accessory: Object.freeze({id: 'developer-sigil', color: '#70e0d1'}),
});

// The owner-authenticated private packager flips these build-local constants.
// The public website and ordinary standalone keep both false.
export function localDeveloperSkin(setting={
  isDeveloper:LOCAL_IS_DEVELOPER,
  enabled:LOCAL_DEVELOPER_APPEARANCE_ENABLED,
}) {
  return setting?.isDeveloper===true&&setting?.enabled===true?DEVELOPER_CHARACTER_SKIN:null;
}
