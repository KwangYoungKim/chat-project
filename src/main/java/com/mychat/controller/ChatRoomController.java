package com.mychat.controller;

import java.util.Optional;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.User;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseBody;

import com.mychat.domain.ChatRoom;
import com.mychat.domain.ChatUser;
import com.mychat.repository.UserRepository;
import com.mychat.service.ChatRoomService;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

@Slf4j
@Controller
@RequestMapping("/rooms")
@RequiredArgsConstructor
public class ChatRoomController {

	private final ChatRoomService chatRoomService;
	private final UserRepository userRepository;
	private final ChatController chatController;
	// 방 생성 API
	@PostMapping("/create")
	public String createRoom(@RequestParam String roomName,
	                         @AuthenticationPrincipal User user) {

	    ChatUser owner = userRepository.findByUsername(user.getUsername())
	            .orElseThrow(() -> new RuntimeException("사용자를 찾을 수 없습니다."));

	    ChatRoom room = chatRoomService.createRoom(roomName, owner);

	    return "redirect:/chat?roomId=" + room.getId();
	}

	// 초대 응답 API (수락/거절)
	@PostMapping("/{roomId}/invite/respond")
	@ResponseBody
	public ResponseEntity<?> respondInvite(@PathVariable Long roomId, @RequestParam boolean accept,
			@AuthenticationPrincipal User user) {
		ChatUser chatUser = userRepository.findByUsername(user.getUsername()).get();
		// handleInvite의 두 번째 인자를 객체가 아닌 ID(Long)로 전달하도록 통일
		chatRoomService.handleInvite(roomId, chatUser.getId(), accept);
		return ResponseEntity.ok().build();
	}

	// 사용자 초대 실행 (방장 전용)
	@PostMapping("/{roomId}/invite/user")
	@ResponseBody
	public ResponseEntity<?> inviteUser(@PathVariable Long roomId,
	                                    @RequestParam String targetUsername,
	                                    @AuthenticationPrincipal User user) {

	    log.info("📩 [초대 요청 수신] 방번호: {}, 초대자: {}, 피초대자: {}", roomId, user.getUsername(), targetUsername);

	    ChatUser invitee = userRepository.findByUsername(targetUsername)
	            .orElseThrow(() -> new RuntimeException("사용자 없음"));

	    chatRoomService.inviteUser(roomId, invitee);

	    String msg = roomId + "|" + user.getUsername() + "님이 당신을 채팅방에 초대했습니다.";

	    chatController.notifyInvite(
	            targetUsername,
	            msg
	    );

	    return ResponseEntity.ok("초대 메시지를 보냈습니다.");
	}
	@PostMapping("/start")
	@ResponseBody
	public ResponseEntity<?> startChat(
	        @RequestParam String targetUsername,
	        @AuthenticationPrincipal User user){

	    ChatUser me = userRepository.findByUsername(user.getUsername())
	            .orElseThrow();

	    ChatUser target = userRepository.findByUsername(targetUsername)
	            .orElseThrow();

	    Optional<ChatRoom> exist =
	            chatRoomService.findRoomBetweenUsers(
	                    me.getUsername(),
	                    targetUsername
	            );

	    ChatRoom room;

	    if(exist.isPresent()){

	        room = exist.get();

	    }else{

	        room = chatRoomService.createRoom("개인채팅", me);

	        // 중복 participant 방지
	        chatRoomService.inviteUser(room.getId(), target);

	    }

	    return ResponseEntity.ok(room.getId());
	}
}