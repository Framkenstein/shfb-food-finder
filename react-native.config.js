// Android uses our own offline map (src/ui/SiteMap.tsx), so leave Google Maps out of the
// Android app: it needs an API key and would contact Google. The iPhone app uses Apple Maps.
module.exports = { dependencies: { 'react-native-maps': { platforms: { android: null } } } };
