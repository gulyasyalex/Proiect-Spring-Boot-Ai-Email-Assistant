console.log("Email Writer Extension - Content Script Loaded");

function createAiReplyButton() {
   const button = document.createElement('div');
   button.className = 'T-I J-J5-Ji aoO v7 T-I-atl L3';
   button.style.marginRight = '2px';
   button.innerHTML = 'AI Reply';
   button.setAttribute('role', 'button');
   button.setAttribute('data-tooltip', 'Generate AI Reply');
   return button;
}

async function getEmailContent() {
    // Wait up to 2 seconds for any .a3s element to appear
    for (let i = 0; i < 20; i++) {
        const allA3s = Array.from(document.querySelectorAll('.a3s, .adn, .ads'));
        // Find the visible one (not aria-hidden and actually rendered)
        const visibleA3s = allA3s.find(el =>
            el.offsetParent !== null &&
            el.closest('[aria-hidden="true"]') === null
        );
        if (visibleA3s) {
            // Try to find .ltr inside, else fallback to textContent
            const ltr = visibleA3s.querySelector('.ltr');
            if (ltr) {
                console.log("Found visible .a3s .ltr:", ltr);
                return ltr.innerText.trim();
            } else {
                console.log("Found visible .a3s, but no .ltr. Using textContent.");
                return visibleA3s.innerText.trim();
            }
        }
        await new Promise(r => setTimeout(r, 100));
    }
    console.log("No visible .a3s element found.");
    return null;
}

function findComposeToolbar() {
    const selectors = [
        '.aDh', // Gmail Compose Toolbar
        '.btC', // Gmail Compose Toolbar
        '[role="dialog"]', // General Dialogs
        '.gU.Up'    // Gmail Compose Toolbar
    ]

    for (const selector of selectors){
        const toolbar = document.querySelector(selector);
        console.log(`Trying selector: ${selector}, found:`, toolbar);
        if (toolbar) {
            console.log(`Found compose toolbar using selector: ${selector}`);
            return toolbar;
        }
    }
    console.log("No compose toolbar found with any selector.");
    return null;
}

function injectButton() {
    console.log("injectButton called");
    const existingButton = document.querySelector('.ai-reply-button');
    if (existingButton) existingButton.remove();

    const toolbar = findComposeToolbar();
    if (!toolbar) {
        console.log("Compose toolbar not found");
        return null;
    }
    console.log("Compose toolbar found, creating Ai Reply button");
    const button = createAiReplyButton();
    button.classList.add('ai-reply-button');
    
    button.addEventListener('click', async () => {
        try{
            button.innerHTML = 'Generating...';
            button.disabled = true;

            const emailContent = getEmailContent();
            const response = await fetch('http://localhost:8080/api/email/generate', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    content: emailContent,
                    tone: "professional short",
                })
            });

            if (!response.ok) {
                throw new Error(`Api request FAILED: ${response.status}`);
            }

            const generatedReply = await response.text();
            const composeBox = document.querySelector('[role="textbox"][g_editable="true"]');
            if (composeBox) {
                composeBox.focus();
                document.execCommand('insertText', false, generatedReply);
            } else {
                console.error("Compose box not found");
            }
        }catch (error) {
            console.error("Failed to generate Reply:", error);
            return;
        }
        finally {
            button.innerHTML = 'AI Reply';
            button.disabled = false;
        }
    });

    toolbar.insertBefore(button, toolbar.firstChild);
}

const observer = new MutationObserver((mutations) => {
    for(const mutation of mutations) {
        const addedNodes = Array.from(mutation.addedNodes);
        const hasComposeElements = addedNodes.some(node =>
            node.nodeType === Node.ELEMENT_NODE &&
            (
                node.matches('.aDh, .btC, [role="dialog"]') ||
                node.querySelector('.aDh, .btC, [role="dialog"]') || 
                node.querySelector('.compose')
            )
        );

        if (hasComposeElements) {
            console.log("Compose Window detected");
            setTimeout(injectButton, 500);
        }
    }
});


observer.observe(document.body, {
    childList: true,
    subtree: true
});
