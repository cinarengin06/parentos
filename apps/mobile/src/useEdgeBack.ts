import {useRef} from 'react';
import {PanResponder} from 'react-native';

// Claim only deliberate horizontal drags beginning at the screen's left edge.
// Vertical scrolling and gestures elsewhere keep their existing responders.
export function useEdgeBack(back:()=>void, enabled=true){
  const latest=useRef({back,enabled});
  latest.current={back,enabled};
  const responder=useRef<ReturnType<typeof PanResponder.create>|null>(null);
  if(!responder.current)responder.current=PanResponder.create({
    onMoveShouldSetPanResponder:(_,g)=>latest.current.enabled&&g.x0<=28&&
      g.dx>14&&Math.abs(g.dx)>Math.abs(g.dy)*1.6,
    onPanResponderRelease:(_,g)=>{
      if(latest.current.enabled&&g.dx>=72&&g.dx>Math.abs(g.dy)*1.6)
        latest.current.back();
    },
    onPanResponderTerminationRequest:()=>true,
  });
  return responder.current.panHandlers;
}
