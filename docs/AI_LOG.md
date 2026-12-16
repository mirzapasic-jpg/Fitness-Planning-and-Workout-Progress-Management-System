# AI Usage Log

## Milestone 1

### AI Tools Used
- ChatGPT: General guidance on project planning, organization, naming conventions, and understanding requirements.
- Codex: Assistance with frontend implementation and testing.

### Important Prompts
- Asked for advice on organizing the project and naming files and folders.
- Asked for clarification of Milestone 1 requirements.
- Asked for help completing and testing the static frontend.

### AI Mistakes and Corrections

#### Case 1: Form Validation
- **Problem:** AI-generated validation did not correctly reject names containing only spaces.
- **How it was identified:** A browser test failed.
- **How it was corrected:** The validation was adjusted to check the trimmed input correctly.

#### Case 2: Incorrect Test Calculation
- **Problem:** AI initially used an incorrect expected training volume.
- **How it was identified:** The expected value did not match the calculated result.
- **How it was corrected:** The test expectation was corrected and the test passed.
## Milestone 2
AI Usage:
I designed the database entities and relationships myself during Milestone 1. I used ChatGPT for occasional guidance and naming suggestions, and Codex for assistance with testing.
Issues and Corrections:
The first approach to reading the requirements document did not work, so I used another method.
There was an issue with a variable in the DAO constructors, which was corrected after checking the code.
Testing:   
The database was imported successfully, and all 98 DAO test checks passed.
--------------------------------------------------------------------------
Milestone 3 – AI Usage Log

AI Tool: ChatGPT
AI was used as a supporting tool during Milestone 3, mainly for assistance with business logic, basic validation rules, testing, and improving documentation text.
The implementation was reviewed and adjusted to fit the existing project structure. AI was not used as a replacement for writing the code.
Issues and corrections:
Some suggested validation rules needed adjustments to match the existing database fields.
Some test suggestions were simplified to make them easier to run and understand.


## Milestone 4 – AI Usage Log

**AI Tools:** ChatGPT
AI was used for testing, debugging, and assistance with authentication, middleware, and frontend integration.
**Issues and corrections:**
- Some authorization rules required adjustments to prevent users from accessing other users' private records.
- Error handling for the external API was improved to ensure the application continues working when the external service is unavailable.
