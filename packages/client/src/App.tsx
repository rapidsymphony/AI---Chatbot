import {  useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';

// Define what message looks like
type Message = {
   role: 'user' | 'assistant';
   content: string;
};
//Type for the items used in out sidebar
type Session = {
   conversation_id : string;
   content : string;    //displayed as title
};

function App() {
   const [input, setInput] = useState('');
   const [message, setMessage] = useState<Message[]>([]); //This means it is an array of message objects
   const [conversationId, setConversationId] = useState< string | null>(null);
   const [isLoading, setIsLoading] = useState(false);

   const [sessions, setSessions] = useState<Session[]>([]);    //stores the lists of previous chats for the sidebar

   //Loads history immediately when the page opens
   useEffect(()=>{
      fetchHistory();
   },[]);
   // --- HELPER FUNCTIONS ---

   // ⭐ NEW: Asks Backend for a list of all conversations
   const fetchHistory = async()=>{
      try {
         const res = await fetch('http://localhost:3001/api/history');
         const data = await res.json();
         setSessions(data); // Save list to state
      } catch (err) {
         console.error('Failed to load history', err);
      }
   };

   //Switch to an old function when clicked on 
   const loadSession = async (id: string) => {
      setIsLoading(true);
      try {
         const res = await fetch(`http://localhost:3001/api/history/${id}`);
         const data = await res.json();

         setMessage(data); // Replace current messages with old ones
         setConversationId(id); // Set the current ID so we continue this chat
      } catch (err) {
         console.error(err);
      } finally {
         setIsLoading(false);
      }
   };

   //start a new chat when click on 
   const startNewChat = () => {
      setMessage([]);
      setConversationId(null);
   };


   //send Message function
   const sendMessage = async() => {
      //dont send if the input is empty or is already loading
      if(!input.trim() || isLoading) return;

      //Add user msg to the screen
      const userMessage = {role: 'user' as const, content: input};
      setMessage((prev) => {
         return [...prev, userMessage];
      }); 
      setInput('');
      setIsLoading(true);
      console.log('📤 Sending to Server:', {
         prompt: input,
         conversationId: conversationId,
      });

      try{
         //send data to backend
         const res = await fetch('api/chat',{
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({
               prompt: input,
               conversationId: conversationId || undefined// send the ID
            })
         })
         
         const data = await res.json();
         if(!res.ok) throw new Error(data.error);

         //Add the AI response to the screen
         const aiMessage = {role: 'assistant' as const, content: data.message};
         setMessage((prev) => [...prev, aiMessage]);

         if(data.conversationId){
            setConversationId(data.conversationId);
            fetchHistory();
         }

      } catch(error){
         console.error(error);
         setMessage((prev) =>{
            return[...prev, {role: 'assistant' as const, content: "Error connecting to server"}];
         })
      } finally{
         setIsLoading(false);    //unlock the button
      }
   };

   return (
      <div className="flex h-screen bg-white">
         {/* ⭐ NEW: LEFT SIDEBAR */}
         <div className="w-64 bg-gray-900 text-white p-4 flex flex-col border-r border-gray-700">
            <h2 className="font-bold text-xl mb-4 p-2">🗂️ History</h2>

            <Button
               onClick={startNewChat}
               className="mb-4 bg-blue-600 hover:bg-blue-700 text-white w-full border-none"
            >
               + New Chat
            </Button>

            {/* List of past chats */}
            <div className="flex-1 overflow-y-auto space-y-2">
               {sessions.map((session) => (
                  <div
                     key={session.conversation_id}
                     onClick={() => loadSession(session.conversation_id)}
                     className={`p-3 rounded cursor-pointer text-sm truncate hover:bg-gray-800 transition ${
                        conversationId === session.conversation_id
                           ? 'bg-gray-700'
                           : ''
                     }`}
                  >
                     {/* Show first 30 chars of the title */}
                     {session.content.substring(0, 30)}...
                  </div>
               ))}
            </div>
         </div>

         {/* 🔄 UPDATED: MAIN CHAT AREA (Right Side) */}
         <div className="flex-1 flex flex-col max-w-3xl mx-auto w-full p-4">
            <h1 className="font-bold text-3xl mb-4 text-center">
               🤖 AI Chatbot
            </h1>

            {/* Chat History Box */}
            <div className="flex-1 overflow-y-auto border rounded-lg p-4 mb-4 bg-gray-50 space-y-4 shadow-inner">
               {message.length === 0 && (
                  <p className="text-gray-400 text-center mt-10">
                     Start a conversation...
                  </p>
               )}

               {message.map((msg, index) => (
                  <div
                     key={index}
                     className={`p-3 rounded-lg max-w-[80%] break-words ${
                        msg.role === 'user'
                           ? 'bg-black text-white ml-auto'
                           : 'bg-white border border-gray-200 mr-auto'
                     }`}
                  >
                     {msg.content}
                  </div>
               ))}

               {isLoading && (
                  <div className="text-gray-500 animate-pulse ml-2">
                     AI is thinking...
                  </div>
               )}
            </div>

            {/* Input Area */}
            <div className="flex gap-2">
               <input
                  className="flex-1 border border-gray-300 rounded-md p-2 focus:outline-none focus:ring-2 focus:ring-black"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
                  placeholder="Type a message..."
                  disabled={isLoading}
               />
               <Button onClick={sendMessage} disabled={isLoading}>
                  {isLoading ? '...' : 'Send'}
               </Button>
            </div>
         </div>
      </div>
   );
}

export default App;
