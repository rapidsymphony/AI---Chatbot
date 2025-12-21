import {  useState } from 'react';
import { Button } from '@/components/ui/button';

// Define what message looks like
type Message = {
   role: 'user' | 'assistant';
   content: string;
};

function App() {
   const [input, setInput] = useState('');
   const [message, setMessage] = useState<Message[]>([]); //This means it is an array of message objects
   const [conversationId, setConversationId] = useState< string | null>(null);
   const [isLoading, setIsLoading] = useState(false);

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
      <div className="max-w-2xl mx-auto p-4 flex flex-col h-screen">
         <h1 className="font-bold text-3xl mb-4 text-center">🤖 AI Chatbot</h1>

         {/* CHAT AREA */}
         <div className="flex-1 overflow-y-auto border rounded-lg p-4 mb-4 bg-gray-50 space-y-4 shadow-inner">
            
            {message.length === 0 && (
               <p className="text-gray-400 text-center mt-10">Start a conversation...</p>
            )}
            
            {message.map((msg, index) => (
               <div
                  key={index}
                  className={`p-3 rounded-lg max-w-[80%] break-words ${
                     msg.role === 'user'
                        ? 'bg-black text-white ml-auto'  // User = Black (Right)
                        : 'bg-white border border-gray-200 mr-auto' // AI = White (Left)
                  }`}
               >
                  {msg.content}
               </div>
            ))}

            {isLoading && <div className="text-gray-500 animate-pulse ml-2">AI is thinking...</div>}
         </div>

         {/* INPUT AREA */}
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
               {isLoading ? "..." : "Send"}
            </Button>
         </div>

         <div className="text-xs text-gray-300 text-center mt-2">
            Session ID: {conversationId || "New"}
         </div>
      </div>
   );
}

export default App;
