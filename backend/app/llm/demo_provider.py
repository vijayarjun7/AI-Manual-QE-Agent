import json
from app.llm.base import LLMProvider


DEMO_RESPONSE = json.dumps([
    {
        "testCaseName": "Successful login with valid credentials",
        "objective": "Verify that a registered user can log in with correct email and password and is redirected to the dashboard",
        "preconditions": "User account exists with email user@example.com | password Test@1234. Application is accessible.",
        "priority": "High",
        "steps": [
            {"stepNumber": 1, "description": "Navigate to the login page", "testData": "https://app.example.com/login", "expectedResult": "Login form is displayed with Email and Password fields and a Login button"},
            {"stepNumber": 2, "description": "Enter a valid registered email address", "testData": "user@example.com", "expectedResult": "Email is entered without error; field border stays neutral"},
            {"stepNumber": 3, "description": "Enter the correct password", "testData": "Test@1234", "expectedResult": "Password is masked with bullet characters"},
            {"stepNumber": 4, "description": "Click the Login button", "testData": "", "expectedResult": "Spinner appears briefly; user is redirected to /dashboard"},
            {"stepNumber": 5, "description": "Verify user identity in the nav bar", "testData": "", "expectedResult": "User avatar and display name 'Jane Doe' visible in the top-right navigation"}
        ],
        "labels": ["smoke", "regression"],
        "component": "Authentication",
        "jiraStoryKey": "AUTH-101"
    },
    {
        "testCaseName": "Login fails with incorrect password",
        "objective": "Verify an inline error message appears when a registered user enters a wrong password",
        "preconditions": "User account exists with email user@example.com. Account is not locked.",
        "priority": "High",
        "steps": [
            {"stepNumber": 1, "description": "Navigate to the login page", "testData": "https://app.example.com/login", "expectedResult": "Login form displayed"},
            {"stepNumber": 2, "description": "Enter a valid registered email", "testData": "user@example.com", "expectedResult": "Email accepted"},
            {"stepNumber": 3, "description": "Enter an incorrect password", "testData": "WrongPass!", "expectedResult": "Field accepts input (masked)"},
            {"stepNumber": 4, "description": "Click Login", "testData": "", "expectedResult": "Error message shown: 'Invalid email or password.' User remains on login page. No redirect occurs."}
        ],
        "labels": ["regression"],
        "component": "Authentication",
        "jiraStoryKey": "AUTH-101"
    },
    {
        "testCaseName": "Account lockout after 5 consecutive failed attempts",
        "objective": "Verify the account is temporarily locked after 5 failed logins to prevent brute-force attacks",
        "preconditions": "User account exists. Account is NOT currently locked. Failed attempt counter is 0.",
        "priority": "High",
        "steps": [
            {"stepNumber": 1, "description": "Attempt login with wrong password 5 times in succession", "testData": "Email: user@example.com | Passwords: wrong1 … wrong5", "expectedResult": "Error shown after each attempt; attempt counter increments"},
            {"stepNumber": 2, "description": "On the 6th attempt use the correct password", "testData": "Email: user@example.com | Password: Test@1234", "expectedResult": "Account is locked. Message: 'Account locked due to too many failed attempts. Try again in 30 minutes.' No login occurs."},
            {"stepNumber": 3, "description": "Wait 30 minutes and attempt login with correct credentials", "testData": "Email: user@example.com | Password: Test@1234", "expectedResult": "Login succeeds; user redirected to dashboard; lockout counter reset"}
        ],
        "labels": ["regression", "edge"],
        "component": "Authentication",
        "jiraStoryKey": "AUTH-101"
    },
    {
        "testCaseName": "Login form validation with empty fields",
        "objective": "Verify client-side validation prevents form submission and highlights empty required fields",
        "preconditions": "Login page is accessible. No prior input in the form.",
        "priority": "Medium",
        "steps": [
            {"stepNumber": 1, "description": "Navigate to the login page", "testData": "", "expectedResult": "Login form displayed"},
            {"stepNumber": 2, "description": "Leave Email and Password fields blank and click Login", "testData": "", "expectedResult": "Form not submitted. Inline errors shown: 'Email is required' and 'Password is required' beneath respective fields. Fields highlighted in red."}
        ],
        "labels": ["regression"],
        "component": "Authentication",
        "jiraStoryKey": "AUTH-101"
    },
    {
        "testCaseName": "Login with invalid email format",
        "objective": "Verify email format validation rejects malformed email addresses before submission",
        "preconditions": "Login page is accessible.",
        "priority": "Medium",
        "steps": [
            {"stepNumber": 1, "description": "Enter a malformed email address", "testData": "notanemail@", "expectedResult": "Field accepts input"},
            {"stepNumber": 2, "description": "Enter any password and click Login", "testData": "AnyPassword1", "expectedResult": "Inline error: 'Please enter a valid email address.' Form not submitted."}
        ],
        "labels": ["edge"],
        "component": "Authentication",
        "jiraStoryKey": "AUTH-101"
    },
    {
        "testCaseName": "Password field masks input and supports show/hide toggle",
        "objective": "Verify the password is always masked by default and the eye icon correctly toggles visibility",
        "preconditions": "Login page is accessible.",
        "priority": "Low",
        "steps": [
            {"stepNumber": 1, "description": "Click into the Password field and type a password", "testData": "MySuperSecret1!", "expectedResult": "Characters display as bullet/asterisk — plaintext not visible"},
            {"stepNumber": 2, "description": "Click the eye/show icon next to the password field", "testData": "", "expectedResult": "Password is revealed in plain text; icon changes to 'hide' state"},
            {"stepNumber": 3, "description": "Click the eye/hide icon again", "testData": "", "expectedResult": "Password is masked again"}
        ],
        "labels": ["smoke"],
        "component": "Authentication",
        "jiraStoryKey": "AUTH-101"
    }
])


class DemoProvider(LLMProvider):
    @property
    def name(self) -> str:
        return "demo"

    async def generate(self, prompt: str) -> str:
        return DEMO_RESPONSE
