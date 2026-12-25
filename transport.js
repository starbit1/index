// Fallback for old HTTP bookmarks. The hosting provider must also enforce TLS.
if(location.protocol==='http:'&&['starbit.family','www.starbit.family'].includes(location.hostname)){
 const path=['/','/index.html','/members.html','/live.html','/wallet.html','/business.html','/admin.html'].includes(location.pathname)?location.pathname:'/'
 location.replace('https://starbit.family'+path)
}
