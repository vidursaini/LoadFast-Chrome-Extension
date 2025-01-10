// Message buffer to handle race conditions
let messageBuffer = [];
let isProcessingReady = false;

// Listen for messages and buffer them until processing is ready
window.addEventListener("message", (event) => {
  if (isProcessingReady && window.forwardMessage) {
    window.forwardMessage(event);
  } else {
    messageBuffer.push(event);
  }
});

// Function to process buffered messages when ready
window.clearMessageBuffer = () => {
  isProcessingReady = true;
  while (messageBuffer.length > 0) {
    const event = messageBuffer.shift();
    if (window.forwardMessage) {
      window.forwardMessage(event);
    }
  }
};

// Initialize processing state
window.initializeProcessing = () => {
  isProcessingReady = true;
  window.clearMessageBuffer();
};
