// Only build-time, non-secret Meta app ID and client token are supported.
// Never use a Meta app secret, system user token or personal access token.
function attributionConfig(env = {}) {
  if (env.PAYPLACE_META_ATTRIBUTION !== 'enabled') return { enabled:false };
  const appID = env.PAYPLACE_META_APP_ID || '';
  const clientToken = env.PAYPLACE_META_CLIENT_TOKEN || '';
  if (!/^\d{5,30}$/.test(appID) || !/^[A-Za-z0-9_-]{16,128}$/.test(clientToken))
    throw new Error('Meta attribution enabled without reviewed app ID/client token.');
  return { enabled:true, appID, clientToken };
}
function withMetaAttribution(config, env = process.env) {
  const { withInfoPlist, withAndroidManifest } = require('expo/config-plugins');
  const meta = attributionConfig(env);
  config.extra = {...config.extra, metaAttributionEnabled:meta.enabled};
  config = withInfoPlist(config, mod => {
    const p=mod.modResults;
    p.FacebookAutoInitEnabled=false;
    p.FacebookAutoLogAppEventsEnabled=false;
    p.FacebookAdvertiserIDCollectionEnabled=false;
    if (meta.enabled) {
      p.FacebookAppID=meta.appID;
      p.FacebookClientToken=meta.clientToken;
      p.FacebookDisplayName='PayPlace';
      p.NSUserTrackingUsageDescription='If you choose, allow PayPlace to measure ads with Meta. This is optional and no budget or bank data is shared.';
      // Meta’s documented SKAdNetwork IDs. No automatic app events or IDFA.
      const networks = p.SKAdNetworkItems || [];
      for (const id of ['v9wttpbfk9.skadnetwork','n38lu8286q.skadnetwork'])
        if (!networks.some(x=>x.SKAdNetworkIdentifier===id)) networks.push({SKAdNetworkIdentifier:id});
      p.SKAdNetworkItems=networks;
    } else {
      delete p.FacebookAppID; delete p.FacebookClientToken;
    }
    return mod;
  });
  // Android attribution stays off. The SDK is native/autolinked, so explicitly
  // override merged library manifest settings even when no Meta app ID is used.
  return withAndroidManifest(config, mod=>{
    const m=mod.modResults.manifest;
    const app=m.application?.[0];
    if(app) {
      app['meta-data'] ||= [];
      for(const name of ['com.facebook.sdk.AutoInitEnabled','com.facebook.sdk.AutoLogAppEventsEnabled','com.facebook.sdk.AdvertiserIDCollectionEnabled']) {
        app['meta-data']=app['meta-data'].filter(x=>x.$?.['android:name']!==name);
        app['meta-data'].push({ $:{'android:name':name,'android:value':'false','tools:replace':'android:value'} });
      }
      m.$['xmlns:tools'] ||= 'http://schemas.android.com/tools';
      m['uses-permission'] ||= [];
      m['uses-permission']=m['uses-permission'].filter(x=>x.$?.['android:name']!=='com.google.android.gms.permission.AD_ID');
      m['uses-permission'].push({$:{'android:name':'com.google.android.gms.permission.AD_ID','tools:node':'remove'}});
    }
    return mod;
  });
}
module.exports={attributionConfig, withMetaAttribution};
