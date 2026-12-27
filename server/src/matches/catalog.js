// The simulated fixtures. `demo` is the match the API contract names; the others are extra matches so the
// home screen has more than one game. All teams and players are invented.
// `pace` multiplies SIM_BALL_MS: the extra matches bowl more slowly to keep the database and hosting load small.
export const CATALOG = [
  { id: 'demo', title: 'Krik Kings vs Buzz Blazers (Live Demo)', teamA: 'Krik Kings', teamB: 'Buzz Blazers', totalOvers: 10, competition: 'Premier 10', pace: 1 },
  { id: 'harbour-deccan', title: 'Harbour Hawks vs Deccan Dynamos', teamA: 'Harbour Hawks', teamB: 'Deccan Dynamos', totalOvers: 10, competition: 'Premier 10', pace: 2,
    squads: {
      1: ['Ayaan Kapoor', 'Reyansh Das', 'Aniket Shah', 'Farhan Mirza', 'Gaurav Hegde', 'Lakshya Jain', 'Mohit Saran', 'Naveen Kurup', 'Parth Mehta', 'Ritvik Sinha', 'Soham Gokhale'],
      2: ['Abhinav Reddy', 'Chirag Bhat', 'Daksh Suri', 'Eshan Wadia', 'Hemant Yadav', 'Imran Sheikh', 'Jatin Bajaj', 'Kunal Apte', 'Madhav Pai', 'Nitin Rawat', 'Ojas Kelkar'],
    } },
  { id: 'monsoon-thar', title: 'Monsoon Mavericks vs Thar Tigers', teamA: 'Monsoon Mavericks', teamB: 'Thar Tigers', totalOvers: 5, competition: 'Blast 5', pace: 2,
    squads: {
      1: ['Advik Menon', 'Bharat Nanda', 'Deepak Toor', 'Girish Kamath', 'Harshit Vyas', 'Kiran George', 'Manish Dogra', 'Pavan Shenoy', 'Rajat Bedi', 'Tarun Sood', 'Vivek Panicker'],
      2: ['Akash Rathore', 'Bhuvan Purohit', 'Devansh Chauhan', 'Hitesh Bishnoi', 'Jayant Solanki', 'Lokesh Tanwar', 'Mayank Khatri', 'Piyush Shekhawat', 'Sahil Godara', 'Utkarsh Vyas', 'Yuvraj Bhati'],
    } },
  { id: 'coastal-valley', title: 'Coastal Comets vs Valley Vipers', teamA: 'Coastal Comets', teamB: 'Valley Vipers', totalOvers: 5, competition: 'Blast 5', pace: 2,
    squads: {
      1: ['Alan Mathew', 'Brijesh Naik', 'Clyde Pinto', 'Denzil Lobo', 'Irfan Kunju', 'Joel Dsouza', 'Melvin Rego', 'Nevin Thomas', 'Rohit Salian', 'Sanjay Poojary', 'Vinay Bangera'],
      2: ['Aamir Wani', 'Bilal Dar', 'Danish Lone', 'Faisal Bhat', 'Junaid Mir', 'Musaib Shah', 'Owais Rather', 'Rayees Ganai', 'Suhail Zargar', 'Tahir Malik', 'Zubair Sofi'],
    } },
];

export const catalogFor = (id) => CATALOG.find((m) => m.id === id) ?? null;
