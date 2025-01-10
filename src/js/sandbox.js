class SandboxHandler {
  constructor() {
    this.insertionDiv = document.getElementById("insertion-html");
    this.setupMessageHandling();
    this.initialize();
  }

  initialize() {
    if (!this.insertionDiv) {
      console.error("Insertion div not found");
      return;
    }

    // Initialize the sandbox
    this.insertionDiv.addEventListener("input", this.handleInput.bind(this));
    this.insertionDiv.addEventListener("paste", this.handlePaste.bind(this));

    // Signal that we're ready to process messages
    window.initializeProcessing();
  }

  setupMessageHandling() {
    // Set up message forwarding
    window.forwardMessage = (event) => {
      try {
        if (!event.data || typeof event.data !== "object") return;

        const { type, data } = event.data;
        switch (type) {
          case "INSERT_TEXT":
            this.handleTextInsertion(data);
            break;
          case "CLEAR_CONTENT":
            this.clearContent();
            break;
          case "GET_CONTENT":
            this.sendContent();
            break;
          default:
            console.log("Unknown message type:", type);
        }
      } catch (error) {
        console.error("Error processing message:", error);
        this.sendError(error);
      }
    };
  }

  handleTextInsertion(text) {
    try {
      if (!this.insertionDiv) return;

      const selection = window.getSelection();
      const range = selection?.getRangeAt(0);

      if (range) {
        range.deleteContents();
        const textNode = document.createTextNode(text);
        range.insertNode(textNode);
        range.setStartAfter(textNode);
        range.setEndAfter(textNode);
        selection?.removeAllRanges();
        selection?.addRange(range);
      } else {
        this.insertionDiv.textContent = text;
      }

      this.notifySuccess("insert");
    } catch (error) {
      this.sendError(error);
    }
  }

  handleInput(event) {
    try {
      window.parent.postMessage(
        {
          type: "CONTENT_CHANGED",
          content: this.insertionDiv?.textContent || "",
        },
        "*"
      );
    } catch (error) {
      this.sendError(error);
    }
  }

  handlePaste(event) {
    try {
      event.preventDefault();
      const text = event.clipboardData?.getData("text/plain") || "";
      this.handleTextInsertion(text);
    } catch (error) {
      this.sendError(error);
    }
  }

  clearContent() {
    if (this.insertionDiv) {
      this.insertionDiv.textContent = "";
      this.notifySuccess("clear");
    }
  }

  sendContent() {
    window.parent.postMessage(
      {
        type: "CONTENT_RESPONSE",
        content: this.insertionDiv?.textContent || "",
      },
      "*"
    );
  }

  notifySuccess(action) {
    window.parent.postMessage(
      {
        type: "OPERATION_SUCCESS",
        action,
      },
      "*"
    );
  }

  sendError(error) {
    window.parent.postMessage(
      {
        type: "OPERATION_ERROR",
        error: error.message,
      },
      "*"
    );
  }
}

// Initialize the sandbox handler
new SandboxHandler();
