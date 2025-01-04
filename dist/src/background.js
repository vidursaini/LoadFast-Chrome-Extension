chrome.runtime.onInstalled.addListener(()=>{console.log("Text Expander installed")}),chrome.runtime.onMessage.addListener((e,t,n)=>("CHECK_TRIGGER"===e.type&&chrome.storage.sync.get(["snippets"],n=>{let s=(n.snippets||[]).find(t=>t.trigger===e.text);s&&chrome.tabs.sendMessage(t.tab.id,{type:"EXPAND_TEXT",trigger:e.text,content:s.content})}),!0));
//# sourceMappingURL=background.js.map
